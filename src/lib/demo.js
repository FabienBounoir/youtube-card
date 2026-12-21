// What a first visit shows: a real video, with everything each card style needs.
// Figures from December 2026. The video has since been renamed "J'arrête le design."

/**
 * "4 years ago", in the visitor's language
 * @param {string} date
 * @param {string} language
 */
const yearsAgo = (date, language) =>
	new Intl.RelativeTimeFormat(language).format(
		-Math.floor((Date.now() - new Date(date).getTime()) / (365.25 * 24 * 3600 * 1000)),
		'year'
	);

/**
 * Shown as long as no comment was loaded. The author and the text are made up and translated:
 * never sign an invented comment with a real person's name.
 * @param {(key: string) => string} translate
 * @param {string} language
 */
export const demoComment = (translate, language) => ({
	author: translate('cards.example_author'),
	avatar: '/demo/viewer.svg',
	text: translate('cards.example_comment'),
	likes: '395',
	time: new Intl.RelativeTimeFormat(language).format(-2, 'day')
});

/** @param {string} language */
export const demoCard = (language) => ({
	thumbnail: '/thumbnail.webp',
	title: 'Je quitte mon CDI de Designer',
	duration: '9:27',
	views: '31 k',
	likes: '1.9 k',
	time: yearsAgo('2022-08-14', language),
	channel: 'Basti Ui',
	handle: '@bastiui',
	channelLogo: '/demo/logo.jpg',
	banner: '/demo/banner.jpg',
	subscribers: '159 k',
	videoCount: '437',
	description: 'Design d’interface et graphisme ✌️',
	videosKind: 'latest',
	videos: [
		{
			title: "J'ai créé le DUOLINGO du langage des JEUNES",
			thumbnail: '/demo/video-1.jpg'
		},
		{
			title: 'Pourquoi les Affiches IA sont aussi MOCHES ?',
			thumbnail: '/demo/video-2.jpg'
		},
		{
			title: 'Whatnot : Le nouveau Sponsor YouTube qui te met en DANGER',
			thumbnail: '/demo/video-3.jpg'
		}
	]
});
