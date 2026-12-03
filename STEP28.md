# Technical blog

After Step 28 is approved and deployed, open **Technical Blog** in Pages CMS on `main`. Create an entry with a unique lowercase slug and both language versions. Use a publication date, then set **Publication status** to **Published** when ready. Keep the slug unchanged after publication to preserve the article URL.

**A draft saved to this public repository is readable on GitHub**, including through repository history. Keep confidential drafts and media outside the repository. Publish screenshots only after removing credentials, internal addresses, company details, and other sensitive information. Unpublishing or deleting an entry removes it from subsequent site builds and the sitemap. GitHub history may still contain earlier versions.

Write both bodies in Markdown. In Pages CMS Source mode, a screenshot on its own line with a title produces a caption on the site:

```markdown
![Describe the screenshot](/assets/blog/screenshot.webp "Caption for the screenshot")
```

Use fenced blocks with language identifiers such as `bash`, `powershell`, `python`, `yaml` or `json`. HTML is shown as plain text, and article images must be local JPEG, PNG, or WebP assets up to 2 MiB. Blog media used only by drafts is excluded from fresh site artifacts.

## Build and preview

Use Node 24 and run `npm ci --ignore-scripts`, then `node scripts/build-site.mjs`. A production artifact also runs `node scripts/add-web-analytics.mjs` and preserves the Google verification file through the existing Pages workflow. English is the default crawlable version at each canonical URL. The language preference switches to the French content on the same URL.

## Local synchronization rollout

The installed Windows sync service pins the reviewed builder. Prepare its Step 28 update with `node scripts/prepare-blog-sync.mjs C:\dev\portfolio-sync <new-staging-folder>` after installing the locked dependencies. This builds a staging bundle without writing to the installed service. Test the bundle on a disposable mirror before installing it. During the approved rollout, back up the installed sync entry point, stop the sync service briefly, copy the staged `sync.cjs` and `step28-build` folder into the service directory, and restart it. The existing mirror and local configuration remain in place. The updated service can still serve the previous approved builder for rollback.
