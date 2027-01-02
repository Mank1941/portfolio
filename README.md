# prospermanyele

Portfolio site: a computer running off a VHS tape. Side A is film, Side B is programming.

## Updating the site

Edit a file, save, push to `main` (or edit it straight on github.com). No HTML needed.

| To change | Edit |
| --- | --- |
| Film projects | `content/film.txt` |
| Programming projects | `content/programming.txt` |
| Bio, contact, skills, recent work, education | `content/site.txt` |
| Instagram feed | paste your profile link in `content/instagram.txt` |
| Letterboxd | the profile and list links in `content/letterboxd.txt`. Updated once a day |
| Music | drop MP3s into `DJ/`. Each folder is its own playlist (see `DJ/README.txt`) |
| Live music | the YouTube playlist link in `content/music.txt` |
| Substack articles | the link in `content/substack.txt`. New articles are picked up once a day |
| Resume | replace `content/resume.pdf` (same name) |
| Project stills | drop into `content/images/`, then use the file name after `image:` |
| PhotoLab photos | drop into a folder in `photolab/`. Each folder is one roll |

A new project is just:

```
=== My New Film
type: Short Film
date: January 2027
image: new-film.png
watch: https://youtu.be/xxxxxxxxxxx
logline: One line about it.
roles:
- Director
```

The site reads the txt files directly, so text changes need no build. Images do: after each push the
**Build site data** action (`.github/workflows/build.yml`) lists the PhotoLab and DJ folders, makes small
fast-loading copies in `generated/`, and republishes. It also checks the txt files; typos and missing
images appear as warnings on the run in the Actions tab. Never edit `generated/` by hand.

## Running it locally

```bash
npm install
npm run build   # only needed after changing images
npm start       # http://localhost:8000
```

Skipping around inside a song does not work on this local server, only on the live site.

Opening `index.html` by double-clicking does not work; browsers block reading the txt files that way.
