---
title: Example post
date: 2026-12-21
description: A one-line summary, shown in the post list and in link previews.
draft: true
---

This is a draft, so it only shows up when you run the site locally. Copy this file to start a new post, and remove the `draft` line when it's ready to publish.

## A heading

Regular text with **bold**, *italics*, a [link](https://haripatell.com) and some `inline code`.

- A bullet
- Another bullet

1. First
2. Second

> A quote.

```ts
// Name the language after the opening ``` to get colors
function greet(name: string, times = 2) {
  return `Hello, ${name}! `.repeat(times)
}

console.log(greet('world'))
```

| Column | Another |
| ------ | ------- |
| One    | Two     |

---

Quotes and dashes are tidied up for you: "straight quotes" become curly -- and two hyphens become a dash.

To add an image, put the file in `public/blog/` and write `![What it shows](/blog/my-photo.jpg "An optional caption")` on its own line.

![Preview card for haripatell.com](/og-image.png "The text in quotes becomes the caption")
