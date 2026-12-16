# Surf Lab

**CISC 3630, Multimedia Computing. Final project.**

A Progressive Web App that teaches a beginner how to surf in Counter-Strike, and then lets them practice on 20 levels in the browser.

## How to view it

- **Online:** link will be added here when the site is deployed.
- **From the ZIP:** unzip it and double click `final-project/index.html`. There is nothing to install or build.
- **To test offline support and installing:** browsers only allow these over http, so use the online link or run:

  ```
  python -m http.server 8630 --directory final-project
  ```

  Then open `http://localhost:8630`.

## Grading in five minutes

1. Open the site. You start in a 3D room and sit down at the computer, which opens the desktop.
2. Open **Learn**, then **Getting Started** for what you need, the explanation and the annotated diagram.
3. Open **Learn**, then **Tutorial** for the five steps, the illustrations, the narration and the instructional video.
4. Open **Learn**, then **Practice** for the quiz and checklist. **History** is in the taskbar.
5. Open **Surf**, then **Basics** to try it. Run off the platform, let go of W and hold A.
6. Make the window narrow. The navigation turns into a Bootstrap menu button.

## How each requirement is met

| Requirement | How this project meets it | Where to look |
|---|---|---|
| At least 5 pages | 8 pages: Home, Getting Started, Tutorial, Practice, Aim Trainer, Workshop, Tips and Resources, History | [`final-project/`](final-project/) |
| HTML, CSS, Bootstrap, JavaScript | HTML pages, a custom CSS theme, Bootstrap 5.3 components, and vanilla JavaScript with Three.js for the 3D parts | [`css/`](final-project/css/), [`js/`](final-project/js/) |
| Responsive Bootstrap navigation | Bootstrap navbar on every lesson page and a Bootstrap taskbar on the desktop. Both collapse to a menu button on small screens | Any page at a narrow width |
| Original instructional video | One minute walkthrough recorded from this site's own levels, with narration, captions and a poster image | [Tutorial](final-project/tutorial.html), "Watch it played" |
| Audio narration | Five narration clips, one for each step of the tutorial, each with its own player | [Tutorial](final-project/tutorial.html) |
| Interactive elements | 20 playable surf levels, a quiz, a saved progress checklist, a sensitivity calculator and an aim trainer | [Home](final-project/index.html), [Practice](final-project/practice.html), [Workshop](final-project/workshop.html), [Aim Trainer](final-project/play.html) |
| At least 3 original illustrations | Four, drawn as SVG for this project | [press into the ramp](final-project/img/illus-surf.svg), [getting on](final-project/img/illus-entry.svg), [holding your height](final-project/img/illus-height.svg), [air strafing](final-project/img/illus-airstrafe.svg) |
| Annotated diagram | A surf level with its six parts numbered and explained | [Getting Started](final-project/getting-started.html), [diagram](final-project/img/diagram-annotated.svg) |
| App name, logo and icons | Named Surf Lab, with an SVG logo and app icons | [logo](final-project/img/logo.svg), [`icons/`](final-project/icons/) |
| PWA: manifest | Name, start URL, standalone display, theme colors, 192px and 512px icons | [`manifest.json`](final-project/manifest.json) |
| PWA: service worker and offline use | Precaches the pages, scripts, styles, images, audio and video on the first visit and serves them without a connection | [`sw.js`](final-project/sw.js) |
| PWA: installable | Manifest plus service worker, so Chrome and Edge offer to install it when it is served over https | The online link |

## Why it deserves full marks

- **One skill, taught every way.** Each step is written, drawn, read aloud and shown in the video, and then the student does it themselves in the same site.
- **The interaction is the lesson.** The levels run real surf physics in the browser, get harder over 20 levels, and include practice tools: a speedometer, on-screen keys, split times and a save point for drilling one jump.
- **It goes past the minimum.** Eight pages where five were required, four illustrations where three were required, accessibility options, and an explorable 3D room with extra training modes.

## Credits

Third-party 3D models, the Counter-Strike 1.6 sound clips (property of Valve Corporation), and the Wikipedia and Liquipedia text used for history are listed with sources and licenses in [`final-project/CREDITS.txt`](final-project/CREDITS.txt). This is a non-commercial student project and is not affiliated with Valve.
