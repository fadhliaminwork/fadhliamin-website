# Fadhli Amin: personal website

Static site (HTML + CSS + vanilla JavaScript), published at https://fadhliamin.my

```
index.html      all content
css/style.css   design (colours at the top of the file)
js/script.js    mobile menu, active menu link, fade-in effects
assets/         future images, favicon
```

## Publish changes
Edit a file, save it, then run in the folder (or double-click publish.bat):
```
git add .
git commit -m "Describe the change"
git push
```
Cloudflare rebuilds the live site after each push.

## Editing guide
- **Text:** open `index.html`, search (Ctrl+F) for the sentence, edit, save.
- **Colours:** `css/style.css`, the `:root` block at the top. `--red` is the brand red, `--ink` the dark charcoal, `--grey` the light grey sections.
- **Font sizes:** in `style.css`, edit `font-size` in the `h1`, `h2`, `h3` rules and `body`.
- **Add a contact link later:** in `index.html`, find the comment inside the `contact` section and add a link such as `<a class="btn btn-red" href="https://...">Contact me</a>`.
- **Add a section:** copy a `<section class="sec"> ... </section>` block, give it a new `id`, and add `<li><a href="#newid">Name</a></li>` to the menu. Use `class="sec grey"` for light grey or `class="sec dark"` for the dark band.
- **Add a topic:** copy one `<details> ... </details>` block in the Projects & Knowledge section.
- **Add a profile photo later:** save it in `assets/` and add `<img src="assets/profile.jpg" alt="Fadhli Amin" width="320" height="400">` in the About section.
- **Favicon:** replace the `<link rel="icon" ...>` line in `index.html` with `<link rel="icon" href="assets/favicon.png">`.
