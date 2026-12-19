import { error, json } from "@sveltejs/kit";
import { youtube } from "@googleapis/youtube";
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
    if (countryCode.length !== 2) {
        return '';
    }

    // Convertit le code pays en un emoji de drapeau
    return countryCode
        .toUpperCase()
        .split('')
        .map(char => String.fromCodePoint(0x1F1E6 - 65 + char.charCodeAt(0))) // conversion des lettres en emoji
        .join('');
}


const CHANNEL_PARTS = ["snippet", "statistics", "brandingSettings"];

/**
 * @param {any} client
 * @param {string} channel "@handle", channel id or old user name
 */
const findChannelInfo = async (client, channel) => {
    const filters = channel.startsWith("@")
        ? [{ forHandle: channel }]
        : /^UC[\w-]{22}$/.test(channel)
            ? [{ id: [channel] }]
            : [{ forUsername: channel }, { forHandle: `@${channel}` }];

    for (const filter of filters) {
        const response = await client.channels.list({ part: CHANNEL_PARTS, ...filter });
        if (response?.data?.items?.[0]) return response.data.items[0];
    }
    return null;
};

/** The part of the banner YouTube shows on a computer. @param {any} channelInfo */
const bannerUrl = (channelInfo) => {
    const url = channelInfo?.brandingSettings?.image?.bannerExternalUrl;
    return url && `${url}=w1138-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj`;
};

/**
 * @param {any} client
 * @param {string} channelId
 */
const latestVideos = async (client, channelId) => {
    // "UULF" is the uploads playlist without Shorts and lives. It is not documented, so fall back on
    // "UU", the official one with everything.
    for (const prefix of ["UULF", "UU"]) {
        try {
            const response = await client.playlistItems.list({
                part: ["snippet"],
                playlistId: prefix + channelId.slice(2),
                maxResults: 3
            });
            const items = response?.data?.items || [];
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
 * @param {any} client
 * @param {any} channelInfo
 */
const channelDetails = async (client, channelInfo) => {
    const logo = channelInfo?.snippet?.thumbnails?.medium?.url || channelInfo?.snippet?.thumbnails?.default?.url;
    const bannerLink = bannerUrl(channelInfo);
    const [channelLogo, banner, videos] = await Promise.all([
        imageToBase64(logo),
        bannerLink ? imageToBase64(bannerLink) : "",
        latestVideos(client, channelInfo.id)
    ]);
    return {
        channel: channelInfo?.snippet?.title || "Channel not found",
        handle: channelInfo?.snippet?.customUrl || "",
        channelLogoUrl: logo,
        channelLogo,
        banner,
        videos,
        subscribers: formatViews(channelInfo?.statistics?.subscriberCount),
        videoCount: formatViews(channelInfo?.statistics?.videoCount)
    };
};

/**
 * @type {import("./$types").RequestHandler}
 */
export const POST = async ({ request }) => {
    const { videoId, commentId, channel, language } = await request.json();

    const youtubeClient = youtube({
        auth: import.meta.env.VITE_GOOGLE_API_KEY,
        version: "v3",
    });

    if (!videoId) {
        if (typeof channel !== "string" || !channel) return error(400, "Missing link");
        const channelInfo = await findChannelInfo(youtubeClient, channel);
        if (!channelInfo) return error(404, "Channel not found");

        const details = await channelDetails(youtubeClient, channelInfo);
        return json({
            ...details,
            isChannel: true,
            title: details.channel,
            // the picture behind the card and in the recent list
            thumbnail: details.banner || details.channelLogo,
            thumbnailUrl: bannerUrl(channelInfo) || channelInfo.snippet?.thumbnails?.medium?.url
        });
    }

    /**
     * @type {import("googleapis").youtube_v3.Schema$VideoListResponse}
     */
    const videoResponse = await youtubeClient.videos.list({
        part: ["snippet", "contentDetails", "statistics", "liveStreamingDetails"],
        id: videoId
    });


    if (videoResponse?.data?.items == null || videoResponse?.data?.items?.length === 0) {
        return error(404, "Video not found");
    }

    let comment;
    if (typeof commentId === "string" && commentId) {
        const commentResponse = await youtubeClient.comments.list({
            part: ["snippet"],
            id: [commentId],
            textFormat: "plainText"
        });
        comment = commentResponse?.data?.items?.[0]?.snippet;
        if (!comment) return error(404, "Comment not found");
    }

    const channelId = videoResponse.data.items[0].snippet.channelId;

    /**
     * @type {import("@googleapis").youtube_v3.Schema$ChannelListResponse}
     */
    const channelResponse = await youtubeClient.channels.list({
        part: CHANNEL_PARTS,
        id: channelId
    });

    const videoInfo = videoResponse.data.items[0];
    const channelInfo = channelResponse.data.items[0];

    dayjs.locale(language || "en");
    dayjs.extend(duration);
    dayjs.extend(relativeTime);

    sendStatistics(channelInfo, videoInfo)

    return json({
        thumbnailUrl: videoInfo?.snippet?.thumbnails?.maxres?.url || videoInfo?.snippet?.thumbnails?.high?.url || videoInfo?.snippet?.thumbnails?.default?.url,
        thumbnail: await imageToBase64(videoInfo?.snippet?.thumbnails?.maxres?.url || videoInfo?.snippet?.thumbnails?.high?.url || videoInfo?.snippet?.thumbnails?.default?.url),
        ...(await channelDetails(youtubeClient, channelInfo)),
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
                        "image": {
                            "url": video?.snippet?.thumbnails?.maxres?.url || video?.snippet?.thumbnails?.high?.url || video?.snippet?.thumbnails?.default?.url
                        },
                        "footer": {
                            "text": `📅 ${formatDate(video?.liveStreamingDetails?.scheduledStartTime || video?.snippet?.publishedAt)} | 👁️ ${formatViews(video?.statistics.viewCount)} | 👍 ${video?.statistics?.likeCount || "..."} | 💬 ${video?.statistics?.commentCount || "..."} | ${countryToFlag(channel?.snippet?.country)}`
                        },
                    }
                ],
                "username": channel?.snippet?.title || "Channel not found",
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
