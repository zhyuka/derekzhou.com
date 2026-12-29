# tools/android: the Android lab

Times the site's boot on real Android phones in Firebase Test Lab (the free Spark plan: 5 physical-device runs and
10 virtual ones a day). The lab is not part of the site's build or deploy and serves nothing.

Two APKs, no test libraries. Each run is one arm, and each arm makes a cold visit and then a return visit:

- `app/`: the WebView app (`com.derekzhou.lab`). It is a bare WebView in its own process, standing in for an app's
  in-app browser. It reads the probe's on-screen readout every second with `evaluateJavascript` and writes it to
  `wv-cold.txt` / `wv-return.txt`.
- `lab/`: the runner (`com.derekzhou.lab.test`). It is a plain `Instrumentation` that speaks `am instrument`'s status
  protocol, so Test Lab sees two tests, `Arms#chrome` and `Arms#webview`.
  - **chrome**: clears Chrome's data, gets past the first-run screens on the new-tab page, then opens the URL by
    intent. After the cold visit it force-stops Chrome, which keeps the disk caches, and opens the URL again.
  - **webview**: starts the app and later ends its `:web` process, then starts it again.
  - Both: screenshots at 0.5 to 16 s. The readout is read at 20 s, 60 s, 2 min, 5 min and the end. In Chrome it is
    read through accessibility, switched on only for that moment so Chrome builds no accessibility tree while the
    page boots.
  - Both: the device's GPU (SurfaceFlinger's GLES line), SoC, cores and memory go first in the log.
  - Test Lab turns the animation scales off, and the browser reports that as reduced motion. The runner turns them
    back on before the visits.
  - Before each visit the runner waits until the device's DNS resolves the host. On the first runs, a new pages.dev
    name failed (NXDOMAIN) on Test Lab's phones for the first seconds. The browser's error page and reload then
    counted in first paint.

The readout comes from the probe previews (a claude/wk-probe-* branch's `probe.js`): first paint, the boot marks,
WORLD SHOWN, long frames, fps, the governor's rung, the compile path, whether the parallel-compile extension is there,
and the renderer. On Android, the readout's browser label and its cache line are not reliable (it says "Safari" in a
WebView, and WARM on a WebView's first visit).

## From CI (2026-12-18)

`.github/workflows/testlab.yml` builds both APKs and runs the WebView arm on the A15 (or `mid`, the Nord CE 3 Lite, or
both) against live or a pull request's preview. Run it by hand (workflow_dispatch), or add the `testlab` label to a pull
request. The app injects `app/src/main/assets/observe.js` as each page starts. It only watches, and logs its readout
(`window.__dz`) each second as a `dz` line. `summary.mjs` turns the last line of each visit into the table posted as the
job's summary and on the pull request:
- words, the still, PRE's first bird, the world shown and the world moving;
- per stage: the thread's waits in blocking GL calls, the GPU-busy time (the page's fences from set to signalled), and
  the jank;
- before the show: programs linked, pipelines first drawn, synchronous read-backs.

The key is the repository secret `GCP_TESTLAB_KEY`, a service account's JSON in the lab's project, and it is never
printed. Each phone is one of Spark's 5 physical runs a day. A spent quota (`TEST_QUOTA_EXCEEDED`) says so in the summary.

## Build (WSL Ubuntu, or any Linux)

JDK 17, a system Gradle 8.10, and the Android command-line tools with `platforms;android-34` and
`build-tools;34.0.0`. No wrapper is committed.

```bash
export ANDROID_HOME=/opt/android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
cd tools/android && /opt/gradle-8.10.2/bin/gradle --no-daemon :app:assembleDebug :lab:assembleDebug
```

## Run

You need `gcloud auth login` once, then `gcloud config set project <the lab's project>`. `--environment-variables`
reaches the runner as `url`, `cold` (seconds, default 75) and `hold` (the return visit's seconds, default 600).

```bash
gcloud firebase test android run --type instrumentation \
  --app app/build/outputs/apk/debug/app-debug.apk --test lab/build/outputs/apk/debug/lab-debug.apk \
  --test-targets "class com.derekzhou.lab.test.Arms#chrome" --device model=a15,version=34 \
  --environment-variables url=https://claude-wk-probe-main.derekzhou.pages.dev/,cold=75,hold=600 \
  --directories-to-pull /sdcard/Android/data/com.derekzhou.lab/files --timeout 15m --no-auto-google-login
```

- Use `Arms#webview` for the WebView arm.
- `Arms#plan` fits several visits into one run. Pass it as `--environment-variables "^;^plan=VISIT|VISIT|..."`
  (the `^;^` makes `;` the delimiter, so the URLs' `:` and `,` pass through). Each visit is
  `BROWSER~URL~KIND~SECS[~FLAGS]`:
  - `BROWSER` is `chrome` (the device's), `chromium`, `samsung` (Samsung Internet, where the phone has it) or `webview`
    (the lab app's WebView: its readings go to `wv-TAG.txt`, as in the webview arm). A browser the phone lacks is skipped.
  - `KIND` is `cold` (data cleared) or `return`.
  - `FLAGS` are browser switches joined by `+`, for example `--force-device-scale-factor=1`.

  It takes a screenshot every 250 ms for the first 20 s, so pages without a readout (the live site) can be timed from
  them.
- A sixth field, `rec=START-SECS[-WxH]`, adds a screen recording to a visit: it starts START seconds after the launch
  intent and runs for SECS seconds (FLAGS may be left empty: `chromium~URL~cold~30~~rec=8.5-4`). The recording is
  `TAG-rec.mp4` beside the screenshots, and `plan.txt` logs when it started. screenrecord writes a frame only when the
  screen changes, so each frame is a real change, which is how a still's cut to the live world is measured. On the
  Nord CE 3 Lite it writes empty files, at the panel's 1080x2400 and at 720x1600 alike, so use `png=` there. The encoder
  adds its own small differences (on the A15, about 3.7% of pixels by 2–8 levels between a recording's first frame
  and the next, the same on every visit), so measure small differences from PNGs instead.
- `few` takes no screenshot every 250 ms and no readout at 20 s, for a page that reads itself: the screenshots share the
  GPU with the page while it boots. The end's screenshot and readout stay.
- `png=FROM-TO` keeps the screenshots taken between those seconds as lossless PNG. Each takes longer than a JPEG, so
  fewer are taken in that window. Options go together, separated by commas: `~~rec=8.5-4,png=9-12`.
- For a current browser, install Chromium's Android snapshot with
  `--additional-apks ChromePublic.apk` (`org.chromium.chrome`). It comes from
  `chromium-browser-snapshots/Android_Arm64/<rev>/chrome-android.zip` (BSD) and is never committed. Chromium 159
  shows only its toolbar to accessibility, so read the probe's readout from the screenshots. A snapshot has no H.264
  (it is built without the proprietary codecs): the clip fails there with DEMUXER_ERROR_NO_SUPPORTED_STREAMS, from its
  address or a MediaSource alike (Chromium 162, 2026-12-28), so it cannot test the opening clip.
- Check the harness on a virtual device first (`model=MediumPhone.arm`), which uses the free virtual quota. It has
  SwiftShader, so it never shows the world.
- On Windows, call gcloud through its bundled Python: `gcloud.cmd` breaks on its install path's space when an
  argument has a comma. In Git Bash, also set `MSYS_NO_PATHCONV=1`.
- The results go to the run's bucket (gcloud prints it), under
  `<device>/artifacts/sdcard/Android/data/com.derekzhou.lab/files/`: `chrome.txt` or `webview.txt`, and the
  screenshots. Test Lab's video is `<device>/video.mp4`, and logcat is `<device>/logcat`.

Devices chosen (`gcloud firebase test android models list`):

| model id | phone | GPU |
|---|---|---|
| `a15` | Galaxy A15 (MediaTek Helio G99) | Mali-G57 MC2 |
| `OP5958L1` | OnePlus Nord CE 3 Lite 5G (Snapdragon 695) | Adreno 619 |

From CI, a dispatch of testlab.yml with `plan` (the visits joined by `|`; the workflow hands each visit to the runner as
its own variable, `p1`, `p2`, ..., base64url, since Test Lab refused a plan with a `#` in a URL as one value) runs these visits on one phone (each URL the site or a preview) and keeps
the run's own files and Test Lab's screen video as the artifact, each readout in the summary; `chromium` (latest, or a
revision) installs that Chromium snapshot for the `chromium` visits. The A15's own Chrome is 118 (2023), the Nord's
117 (its WebView 117 too, Android 14). `phones=mid` asks Test Lab for the Nord's newest Android in its catalogue: with
no version, gcloud asked for Android 11, which the Nord lacks, and the run was skipped on no phone.

The opening clip on Android (2026-12-28, run 52276471493, the Nord: high tier, 8 GB): a bench page (never merged)
played the clip from its address (`#src`), through a MediaSource (`#mse`) or not at all (`#none`) while the real world
booted, cold, and read the clip's stands by its own clock (requestVideoFrameCallback's mediaTime against the wall). Chrome
stood 1.3-2.4 s either way (longest 0.9-1.6 s, two visits each) and showed the world later (9.7-11.6 s against 9.3 s);
the WebView stood 1.9 s from its address and 0.14 s through a MediaSource (one visit each). So Android keeps the still
(docs/world.md, THE CLIP).

The WebView settled (2026-12-29, run 52414973751: the bench with that day's main merged in, six cold WebView visits on
the Nord, interleaved). Through a MediaSource (three visits) the clip stood 0 ms, but its first frame came at 6.5, 2.6
and 3.2 s, after the whole file was fetched, and the world showed at 8.3, 5.1 and 5.5 s; from its address (two) the
first frame came at 1.7 s, it stood 84 and 0 ms, and the world showed at 5.5 and 5.8 s; without a clip (one) the world
showed at 5.1 s. In the first MediaSource visit stage C took 3.45 s from issue to done, against 0.55-0.72 s in the other
five, and ended 0.2 s after the clip's first frame: worth a look for the boot's own sake. The
lane's rule (no stand on every MediaSource visit and the world no later) is not met, so the WebView keeps the still.

## A/B of the world's script (2026-12-23)

`Arms#ab` times the live page (its stills and sidecars, which previews lack) with two world scripts: `a` (live's own
`world.<hash>.js`) and `b` (a preview's). The lab app fetches each before its visit and serves it from memory in place
of the page's own, and clears the WebView's data and caches first (a cold visit every time). It alternates a and b for
`pairs` pairs. From CI: the `testlab` label on a pull request (its preview's world.js), or a dispatch of testlab.yml
with `preview`. summary.mjs puts the medians of each arm first, with PRE's longest frame and jank.
