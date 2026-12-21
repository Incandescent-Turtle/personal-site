import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { getBlogs } from '../lib/content';

export async function GET(context) {
	const blogs = await getBlogs();
	return rss({
		title: SITE_TITLE,
		description: SITE_DESCRIPTION,
		site: context.site,
		items: blogs.map((blog) => ({
			title: blog.data.title,
			description: blog.data.description,
			pubDate: blog.data.pubDate,
			link: `/blog/${blog.id}/`,
		})),
	});
}
