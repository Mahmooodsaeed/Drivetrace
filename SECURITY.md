# Security and privacy

DriveTrace runs entirely in your browser:

- **Your files are never uploaded.** Recordings are read with the browser's File API and processed on your device.
- The **last file you opened** is kept in the browser's IndexedDB so **Reopen** can load it again, and your chart selection and theme are kept in `localStorage`. Anyone who can use that browser profile can see them. Clear the site's data to remove them.
- The online version at <https://mahmooodsaeed.github.io/Drivetrace/> is served by **GitHub Pages**, which may keep standard server logs of page visits. Your recordings are never sent there.
- The only other network request is the **Barlow** font from Google Fonts. There's no analytics and no tracking.
- The online version sends a **Content Security Policy** that only allows DriveTrace's own scripts and the font, so injected scripts can't run and the page can't connect anywhere.
- **Inside Claude.** The author also keeps a copy as a Claude artifact. There, the page runs in a sandboxed frame that can't start downloads, so the Download buttons use Claude's download API (`window.claude`). In any other browser that object doesn't exist and the code never runs.

- A **service worker** keeps a copy of the page, its icons and the font so DriveTrace works offline. When you share a recording to DriveTrace from another app on Android, the file goes to that service worker on your phone, waits in the browser's cache until the page opens it, and is then deleted. It is never sent anywhere.

Recordings can contain GPS positions and your car's details. Think twice before attaching one to a public issue.

## Reporting a vulnerability

Please **don't** open a public issue. Use GitHub's **Security → Report a vulnerability** on this repository (private vulnerability reporting), with steps to reproduce. You'll get a reply as soon as possible.
