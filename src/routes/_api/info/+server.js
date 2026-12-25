import { error, json } from "@sveltejs/kit";
import { formatDuration } from "$lib/video";

import dayjs from "dayjs";
import "dayjs/locale/fr";
import "dayjs/locale/en";
import "dayjs/locale/it";
import "dayjs/locale/es";
import relativeTime from "dayjs/plugin/relativeTime";
import duration from "dayjs/plugin/duration";

function countryToFlag(countryCode) {
    // Vérifie que le code pays est valide (deux lettres)
    if (countryCode?.length !== 2) {
        return '';
    }

    // Convertit le code pays en un emoji de drapeau
    return countryCode
        .toUpperCase()
        .split('')
        .map(char => String.fromCodePoint(0x1F1E6 - 65 + char.charCodeAt(0))) // conversion des lettres en emoji
        .join('');
}


/**
 * Reads a YouTube Data API list: "videos", "channels", "comments", "playlistItems"
 * @param {string} resource
 * @param {Record<string, string | number | string[]>} params
 * @returns {Promise<any[]>}
 */
const youtube = async (resource, params) => {
    const url = new URL(`https://www.googleapis.com/youtube/v3/${resource}`);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
    url.searchParams.set("key", import.meta.env.VITE_GOOGLE_API_KEY);

    const response = await fetch(url);
    // Never put the URL in the message: it holds the key.
    if (!response.ok) throw new Error(`YouTube ${resource}: HTTP ${response.status}`);
    return (await response.json()).items || [];
};

const CHANNEL_PARTS = ["snippet", "statistics", "brandingSettings"];

/**
 * @param {string} channel "@handle", channel id or old user name
 */
const findChannelInfo = async (channel) => {
    const filters = channel.startsWith("@")
        ? [{ forHandle: channel }]
        : /^UC[\w-]{22}$/.test(channel)
            ? [{ id: channel }]
            : [{ forUsername: channel }, { forHandle: `@${channel}` }];

    for (const filter of filters) {
        const [found] = await youtube("channels", { part: CHANNEL_PARTS, ...filter });
        if (found) return found;
    }
    return null;
};

/** The part of the banner YouTube shows on a computer. @param {any} channelInfo */
const bannerUrl = (channelInfo) => {
    const url = channelInfo?.brandingSettings?.image?.bannerExternalUrl;
    return url && `${url}=w1138-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj`;
};

/**
 * @param {string} channelId
 */
const latestVideos = async (channelId, popular) => {
    // "UULF" is the uploads playlist without Shorts and lives, "UULP" its most viewed ones. They are not
    // documented, so fall back on "UU", the official one with everything.
    for (const prefix of [popular ? "UULP" : "UULF", "UU"]) {
        try {
            const items = await youtube("playlistItems", {
                part: "snippet",
                playlistId: prefix + channelId.slice(2),
                maxResults: 3
            });
            if (!items.length) continue;
            return await Promise.all(items.map(async ({ snippet }) => ({
                title: snippet.title,
                thumbnail: await imageToBase64(snippet.thumbnails?.high?.url || snippet.thumbnails?.default?.url)
            })));
        } catch {
            // no such playlist: the card does without the videos
        }
    }
    return [];
};

/**
 * @param {any} channelInfo
 * @param {boolean} full with the banner and the latest videos, which only the channel card shows
 * @param {boolean} [popular] the most viewed videos instead of the latest
 */
const channelDetails = async (channelInfo, full, popular = false) => {
    const logo = channelInfo?.snippet?.thumbnails?.medium?.url || channelInfo?.snippet?.thumbnails?.default?.url;
    const bannerLink = full && bannerUrl(channelInfo);
    const [channelLogo, banner, videos] = await Promise.all([
        imageToBase64(logo),
        bannerLink ? imageToBase64(bannerLink) : "",
        full ? latestVideos(channelInfo.id, popular) : undefined
    ]);
    return {
        channelId: channelInfo.id,
        channel: channelInfo?.snippet?.title || "Channel not found",
        handle: channelInfo?.snippet?.customUrl || "",
        channelLogoUrl: logo,
        channelLogo,
        subscribers: formatViews(channelInfo?.statistics?.subscriberCount),
        videoCount: formatViews(channelInfo?.statistics?.videoCount),
        // left out otherwise, which is how the page knows they are missing
        description: (channelInfo?.snippet?.description || "").replace(/\s+/g, " ").slice(0, 200),
        ...(full && { banner, videos, videosKind: popular ? "popular" : "latest" })
    };
};

const LONGEST_COMMENT = 140;

/**
 * The best comments of a video that are short enough to be shown whole: cutting one could change
 * what its author says.
 * @param {string} videoId
 */
const bestComments = async (videoId) => {
    /** @type {any[]} */
    let threads = [];
    try {
        threads = await youtube("commentThreads", {
            part: "snippet", videoId, order: "relevance", maxResults: 50, textFormat: "plainText"
        });
    } catch {
        // comments are turned off on this video
    }
    const comments = threads
        .map(({ snippet }) => snippet.topLevelComment.snippet)
        .filter(({ textDisplay }) => textDisplay?.trim() && textDisplay.length <= LONGEST_COMMENT)
        .slice(0, 6);
    return Promise.all(comments.map(async (comment) => ({
        author: comment.authorDisplayName || "@",
        // a missing picture leaves the initial
        avatar: comment.authorProfileImageUrl
            ? await imageToBase64(comment.authorProfileImageUrl.replace(/=s\d+/, "=s120")).catch(() => "")
            : "",
        text: comment.textDisplay.replace(/\s+/g, " ").trim()
    })));
};

/** What a suggestion shows of a video. @param {string} videoId */
const videoSummary = async (videoId) => {
    const [video] = await youtube("videos", { part: "snippet,contentDetails", id: videoId });
    if (!video) return null;
    dayjs.extend(duration);
    const { maxres, high, default: small } = video.snippet.thumbnails ?? {};
    return {
        id: videoId,
        title: video.snippet.title,
        channel: video.snippet.channelTitle,
        thumbnail: await imageToBase64((maxres ?? high ?? small).url),
        duration: formatDuration(dayjs.duration(video.contentDetails?.duration).asSeconds())
    };
};

/**
 * @type {import("./$types").RequestHandler}
 */
export const POST = async ({ request }) => {
    // full: see channelDetails()
    // only: "comments" or "summary", to complete a card already loaded
    const { videoId, commentId, channel, full, popular, language, only } = await request.json();

    if (only) {
        if (typeof videoId !== "string" || !videoId) return error(400, "Missing link");
        if (only === "comments") return json(await bestComments(videoId));
        const summary = await videoSummary(videoId);
        return summary ? json(summary) : error(404, "Video not found");
    }

    if (!videoId) {
        if (typeof channel !== "string" || !channel) return error(400, "Missing link");
        const channelInfo = await findChannelInfo(channel);
        if (!channelInfo) return error(404, "Channel not found");

        const details = await channelDetails(channelInfo, !!full, !!popular);
        return json({
            ...details,
            isChannel: true,
            title: details.channel,
            // the picture behind the card and in the recent list
            thumbnail: details.banner || details.channelLogo,
            thumbnailUrl: bannerUrl(channelInfo) || channelInfo.snippet?.thumbnails?.medium?.url
        });
    }

    const hasComment = typeof commentId === "string" && !!commentId;
    const [[videoInfo], [commentInfo]] = await Promise.all([
        youtube("videos", {
            part: ["snippet", "contentDetails", "statistics", "liveStreamingDetails"],
            id: videoId
        }),
        hasComment ? youtube("comments", { part: "snippet", id: commentId, textFormat: "plainText" }) : []
    ]);
    if (!videoInfo) return error(404, "Video not found");
    if (hasComment && !commentInfo) return error(404, "Comment not found");
    const comment = commentInfo?.snippet;

    // The comment card shows nothing of the channel. The page asks for it if another style is picked.
    const [channelInfo] = hasComment
        ? []
        : await youtube("channels", { part: CHANNEL_PARTS, id: videoInfo.snippet.channelId });

    dayjs.locale(language || "en");
    dayjs.extend(duration);
    dayjs.extend(relativeTime);

    sendStatistics(channelInfo, videoInfo)

    return json({
        thumbnailUrl: videoInfo?.snippet?.thumbnails?.maxres?.url || videoInfo?.snippet?.thumbnails?.high?.url || videoInfo?.snippet?.thumbnails?.default?.url,
        thumbnail: await imageToBase64(videoInfo?.snippet?.thumbnails?.maxres?.url || videoInfo?.snippet?.thumbnails?.high?.url || videoInfo?.snippet?.thumbnails?.default?.url),
        channelId: videoInfo.snippet.channelId,
        channel: videoInfo.snippet.channelTitle,
        ...(channelInfo && (await channelDetails(channelInfo, !!full, !!popular))),
        title: videoInfo?.snippet?.title || "Title not found",
        views: formatViews(videoInfo?.statistics.viewCount),
        likes: formatViews(videoInfo?.statistics?.likeCount),
        time: dayjs(videoInfo?.snippet?.publishedAt).fromNow(),
        duration: formatDuration(dayjs.duration(videoInfo?.contentDetails?.duration).asSeconds()),
        isLive: videoInfo?.snippet?.liveBroadcastContent === "live",
        viewers: formatViews(videoInfo?.liveStreamingDetails?.concurrentViewers) || 0,
        isUpcoming: videoInfo?.snippet?.liveBroadcastContent === "upcoming",
        startDate: formatDate(videoInfo?.liveStreamingDetails?.scheduledStartTime),
        comment: comment && {
            author: comment.authorDisplayName || "",
            avatar: comment.authorProfileImageUrl ? await imageToBase64(comment.authorProfileImageUrl.replace(/=s\d+/, "=s176")) : "",
            text: comment.textDisplay || "",
            likes: formatViews(comment.likeCount),
            time: dayjs(comment.publishedAt).fromNow()
        }
    })
};

/**
 * 
 * @param {string} dateString 
 * @returns 
 */
function formatDate(dateString) {
    const date = dayjs(dateString);
    return date.format('DD/MM/YYYY HH:mm');
}

/**
 * 
 * @param {any} channel 
 * @param {any} video 
 */
function sendStatistics(channel, video) {
    if (!import.meta.env.VITE_STATISTICS) return console.warn("No statistics URL found");
    try {
        fetch(import.meta.env.VITE_STATISTICS, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                "content": null,
                "embeds": [
                    {
                        "description": `## [${video?.snippet?.title || "Title not found"}](https://www.youtube.com/watch?v=${video?.id})`,
                        "color": 14307151,
                        "fields": [],
                        // small, beside the text, as for the exports
                        "thumbnail": {
                            "url": video?.snippet?.thumbnails?.maxres?.url || video?.snippet?.thumbnails?.high?.url || video?.snippet?.thumbnails?.default?.url
                        },
                        "footer": {
                            "text": `📅 ${formatDate(video?.liveStreamingDetails?.scheduledStartTime || video?.snippet?.publishedAt)} | 👁️ ${formatViews(video?.statistics.viewCount)} | 👍 ${video?.statistics?.likeCount || "..."} | 💬 ${video?.statistics?.commentCount || "..."} | ${countryToFlag(channel?.snippet?.country)}`
                        },
                    }
                ],
                "username": channel?.snippet?.title || video?.snippet?.channelTitle || "Channel not found",
                "avatar_url": channel?.snippet?.thumbnails?.default?.url || null,
                "attachments": []
            })
        })
            .catch(error => {
                console.error('Error while sending statistics :', error);
            });
    } catch (error) {
        console.error('Error while sending statistics :', error);
    }
}

/**
 * 
 * @param {string|number} views 
 * @returns 
 */
const formatViews = (views) => {
    if (!views) return "0";

    const numViews = typeof views === 'string' ? parseInt(views) : views;
    if (isNaN(numViews)) return "0";

    /**
     * @type {Record<string, number>}
     */
    const abbreviations = {
        'Md': 1000000000,
        'M': 1000000,
        'k': 1000
    };

    for (const symbol in abbreviations) {
        if (numViews >= abbreviations[symbol]) {
            const abbreviatedViews = numViews / abbreviations[symbol];

            const roundedViews = Math.round(abbreviatedViews * 10) / 10;
            return `${roundedViews} ${symbol}`;
        }
    }

    return numViews.toString();
}

/**
 * 
 * @param {string} url 
 * @returns 
 */
const imageToBase64 = async (url) => {
    try {
        const response = await fetch(url);
        const imageData = await response.arrayBuffer();

        const base64Image = Buffer.from(imageData).toString('base64');
        return `data:${response.headers.get("content-type") || "image/jpeg"};base64,${base64Image}`;
    } catch (error) {
        console.error('Error while converting image to base64 :', error);
        throw error;
    }
}
