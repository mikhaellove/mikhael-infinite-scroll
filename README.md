# Mikhael Infinite Scroll

A lightweight WordPress plugin that gives Divi 5's Blog and custom Loop modules infinite scroll and "Load More" functionality — without writing a single line of custom query code or replacing Divi's own rendered output.

Instead of reinventing the wheel, the plugin taps directly into Divi's native pagination pipeline: it reads the next-page URL that Divi already generates, fetches that page in the background, and appends the new post cards seamlessly into the existing layout. Your Divi styles, animations, and custom loop templates all stay intact.

---

## Features

- **Two trigger modes** — a click-to-load "Load More" button, or fully automatic loading via the `IntersectionObserver` API as the user scrolls toward the trigger
- **Works with both Divi module types** — the standard Blog module and Divi 5 custom Loop layouts with any template
- **Zero layout interference** — new items are inserted directly after the last existing post card using Divi's own rendered HTML, so your column grid, custom fields, and styling all carry over automatically
- **Loading state management** — a `.is-loading` class prevents duplicate requests during fast scrolling or double-clicks
- **Automatic termination** — the button hides itself (or the observer disconnects) the moment the last page is reached
- **Configurable per instance** — every shortcode on the page can have its own mode, target, and button label
- **No jQuery dependency** — vanilla JavaScript only, under 5KB

---

## Requirements

- WordPress 6.0+
- Divi 5 (theme or plugin)
- The **Divi Pagination module** added to your page or template (see setup below)

---

## Installation

1. Upload the `mikhael-infinite-scroll` folder to `/wp-content/plugins/`
2. Activate the plugin through **Plugins → Installed Plugins** in the WordPress admin
3. Follow the Divi setup steps below before adding the shortcode

---

## Divi Setup

This is the most important part. The plugin works by intercepting the next-page link that Divi's Pagination module outputs — so that module needs to be on the page.

### Step 1 — Add the Divi Pagination module to your layout

Open your page or Theme Builder template in the Divi Visual Builder and add a **Pagination** module. This is what generates the page navigation links the plugin uses as its data source.

> **Critical:** Place the Pagination module **outside** the scope of your Loop. If it lives inside the loop template, Divi will repeat it once per post. It should sit in its own row, either directly after the Loop or elsewhere on the page. It can be hidden from view — the plugin only needs its links to be present in the DOM.

### Step 2 — Configure the Pagination module

In the Pagination module settings:

1. Go to **Content → Target**
2. Set **Target Loop** to your loop (select the row the loop is in)

This connects the Pagination module's page links to your specific loop query. Without this, the links won't correspond to your loop's posts.

### Step 3 — Place the shortcode

Add a **Text module** where you want the "Load More" button (or the invisible auto-scroll trigger) to appear. Typically this goes directly after your loop and pagination area.

Insert the shortcode:

```
[mikhael_infinite_scroll]
```

That's it. On page load the plugin will detect Divi's pagination links, hide the Pagination module, and replace it with the Load More button (or begin observing the trigger element for auto-scroll).

---

## Shortcode Reference

```
[mikhael_infinite_scroll autoload="false" button_text="Load More" target_wrapper=".et_pb_ajax_pagination_container"]
```

### Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `autoload` | `"false"` | Set to `"true"` to automatically load new posts as the user scrolls toward the trigger, with no button required. Uses the browser's native `IntersectionObserver` API with a 300px look-ahead margin. |
| `button_text` | `"Load More"` | The label on the Load More button (manual mode only). |
| `target_wrapper` | `".et_pb_ajax_pagination_container"` | The CSS selector for the container wrapping your Blog module's posts and pagination. You only need to change this if you have multiple Blog modules on the same page and need to target a specific one. Custom Loop layouts don't use this — the container is detected automatically. |

### Examples

**Default — "Load More" button:**
```
[mikhael_infinite_scroll]
```

**Auto-scroll, no button:**
```
[mikhael_infinite_scroll autoload="true"]
```

**Custom button label:**
```
[mikhael_infinite_scroll button_text="Show More Reviews"]
```

**Multiple Blog modules on the same page** — use `target_wrapper` to scope each shortcode to its own module. Wrap each Blog module in a unique CSS class via Divi's **Advanced → CSS Class** field and reference it:
```
[mikhael_infinite_scroll target_wrapper=".my-blog-section .et_pb_ajax_pagination_container"]
```

---

## How It Works

When the page loads, the plugin:

1. Detects whether you're using a standard Divi Blog module or a custom Loop layout, and selects the appropriate container and item selectors automatically
2. Reads the next-page URL from Divi's Pagination module (`.wp-pagenavi .nextpostslink`)
3. Hides the Pagination module from view
4. Renders the Load More button (or arms the IntersectionObserver)

When triggered:

1. Fetches the next page URL with the browser's native `fetch()` API
2. Parses the full HTML response in memory using `DOMParser`
3. Extracts the new post cards from the parsed document
4. Inserts them directly after the last existing card in your loop
5. Advances the internal cursor to the next page's URL (extracted from the fetched page's own pagination links)
6. Fires `post-load` on `document.body` and `divi:setPaginatedContent` on `window` so Divi and any third-party scripts can reinitialise the new content
7. Repeats until no further pages are found, at which point it removes the button and disconnects the observer

---

## Styling the Button

The Load More button renders with the class `mis-load-more`. You can target it in your Divi child theme or custom CSS:

```css
.mis-load-more {
    background-color: #your-brand-color;
    color: #ffffff;
    border: none;
    border-radius: 4px;
    padding: .75em 2.5em;
    font-size: 1rem;
    cursor: pointer;
}

.mis-load-more:hover {
    opacity: 0.85;
}
```

The trigger wrapper element carries the class `mis-trigger`, and receives `mis-done` when all pages have been loaded — useful if you want to show a "You've reached the end" message via CSS:

```css
.mis-trigger.mis-done::after {
    content: "All posts loaded.";
    display: block;
    text-align: center;
    opacity: 0.5;
    margin-top: 1em;
}
```

---

## License

GPL-2.0-or-later
