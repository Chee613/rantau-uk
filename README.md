<div align="center">

<img src="logo/rantau-uk-logo.svg" alt="Rantau UK" width="280" />

# Rantau UK — Far from home, close at heart

**A cinematic, scroll-driven website for a (fictional) network of Malaysians living in the UK.**

[**Live site → rantau-uk-wau.vercel.app**](https://rantau-uk-wau.vercel.app)

<img src="public/img/og.jpg" alt="The Rantau UK wau kite flying over a Kelantan paddy field at dawn" width="100%" />

*Built for the WEB '26 virtual hackathon (2–14 December 2026). All content is demo content for a fictional organisation.*

</div>

---

## The idea

*Merantau* means to leave home to make a life somewhere else. The site tells that story in one continuous flight: a wau bulan (Malaysian moon kite) leaves Mak's house in a Kelantan paddy field at dawn, crosses the sea, survives a first winter in Britain, finds its people, and arrives at Festival Rantau, a Malaysian festival night in London, before the string leads all the way home again.

Every section of the brief (about, history, vision and mission, committee, flagship event, join) sits on that journey, so the content is read as a story rather than a brochure.

## Highlights

| | |
|---|---|
| **One continuous 3D world** | A hand-built Three.js world with custom GLSL shaders: paddy fields, sea, clouds, snow, a London festival and fireworks. Scrolling flies the camera along the story. |
| **Real footage where a camera can't be beaten** | Mak's house and the festival are filmed plates with depth: the sky lags, the near ground leads, mist drifts and lamps glow. Scrolling between them plays real time-lapses: dawn to dusk, dusk to night, night to sunrise. |
| **Menu cut scenes** | Jumping to a section plays a short full-screen scene for that section instead of flying through the whole story. |
| **Fly the wau** | Click the kite to fly it yourself through all 13 Malaysian states. |
| **Sound** | An original score in D, played live in the browser with Web Audio (sape, piano, pad, drum), with real crickets, birds and festival crowd underneath. Off by default. |
| **Calm mode** | One button turns off the 3D world, cut scenes and animated cursor for a plain, still page. It is on automatically for visitors whose system asks for reduced motion, and is remembered on the device. |
| **Working demo features** | Festival countdown, programme tabs, a ticket basket with a demo checkout, an *Add to calendar* (.ics) download, and four mock sign-up forms with full validation. Nothing is sent or stored. |

## How to explore (for judges)

1. **Scroll.** The story plays as you go. *Skip the story* jumps ahead.
2. **Use the menu** to jump to any section with its cut scene.
3. **Click the kite** to fly it yourself. Press <kbd>Esc</kbd> to stop.
4. **Click the night sky** at the festival to launch fireworks.
5. **Turn the music on** with the speaker button (bottom right).
6. **Try Calm mode** with the button above it for the still version of the site.

## Built with

- **[Vite](https://vite.dev)**, no front-end framework
- **[Three.js](https://threejs.org)** with custom GLSL shaders for the world, the filmed plates and every effect
- **[Lenis](https://lenis.darkroom.engineering)** for smooth scrolling with a mouse or trackpad
- **Web Audio API** for the live score and ambience
- **Bricolage Grotesque** (variable font, OFL), self-hosted

## Performance

The first screen is a still image of the world's first frame, with the stylesheet inlined. The 3D world, films and sound load only after the visitor's first move, scroll or tap.

| | Desktop | Phone |
|---|---|---|
| First load | ≈ 225 KB | ≈ 150 KB |
| Whole story | ≈ 20 MB (films stream in as each scene nears) | ≈ 6 MB (stills instead of films) |

- Each film is fetched once and looped from memory; only the clip on screen plays.
- Phones and slow devices automatically drop the depth layers and fireflies, and the renderer lowers its resolution while scrolling fast.
- `vercel.json` sets long-lived cache headers for built assets, images, films and fonts.
- Local Lighthouse runs: **Accessibility, Best Practices and SEO 100**; Performance 93–100 on desktop and 83–97 on mobile (mobile varies with the test machine's load).

## Accessibility

- Keyboard-friendly throughout: skip link, visible focus, and menu jumps that move focus to the section's heading
- Programme tabs follow the ARIA tabs pattern with arrow-key support
- Forms report errors per field and in a summary that screen readers announce; the dialog returns focus to the button that opened it
- The ticket basket reads out each change as a sentence
- Reduced-motion users get Calm mode automatically; the decorative 3D world and cut scenes are hidden from screen readers

## Hackathon brief compliance

- All content from [`content.json`](content.json) appears on the page
- A visible *Demo content — fictional organisation* label on every screen
- Social links point to `#`, with handles shown as text; emails use `.example` addresses
- No real map; the venue is marked as fictional
- An original logo (no BPN or Jata Negara)
- Mock forms only: no personal data is collected, sent or stored

## Run it locally

Requires Node.js 20.19 or later.

```bash
npm install
npm run dev       # development server
npm run build     # production build in dist/
npm run preview   # serve the build on http://localhost:4173
```

## Project structure

```
index.html            the page: every word of the content lives here
src/
  main.js             scroll story, menu, forms, tickets, calendar, Calm mode
  styles.css          all styles (inlined into the page at build time)
  cut.js              full-screen cut scenes for menu jumps
  cursor.js           the comet cursor
  score.js            live music and ambience (Web Audio)
  world/              the 3D world (Three.js)
    index.js          scene, camera path, render loop, quality scaling
    stations.js       every camera shot of the story
    photo.js          filmed plates, time-lapses, depth, mist and cloud transitions
    wau.js            the kite
    places.js, land.js, sky.js, night.js   Kelantan, the sea, Britain, the festival and London
    fly.js, ribbon.js, film.js, common.js  fly mode, the kite's trail, people, shared shader code
public/               images, films, sounds, fonts and icons
logo/                 the Rantau UK logo in SVG and PNG
content.json          the hackathon's content brief
vercel.json           cache headers for Vercel
```

## Credits

- Photographs from Wikimedia Commons under their stated licences (CC BY, CC BY-SA, CC0, public domain), listed in full under **Photo credits** in the site's footer
- Skies and surface textures from [Poly Haven](https://polyhaven.com) (CC0)
- The films and photographs of the paddy field, Mak's house and the festival, the people in the 3D world, and the committee portraits are AI-generated with Google Flow and show fictional people and places. The ambient sound comes from those films' own soundtracks.
- Music composed for the site and generated live in the browser

## Disclaimer

Rantau UK, Festival Rantau, its committee and all figures on this site are fictional and were created for the WEB '26 hackathon. Any resemblance to a real organisation is unintended.
