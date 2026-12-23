# Cutline FM

A browser-based radio edit desk. Two rights holders can independently veto an edit. The producer can listen to the replacement, save both cue sheets and decide whether to seal the local air log.

[Open the desk](https://withkeya.com/play/cutline-fm/) · [Field Index](https://www.withkeya.com/play/field-index/) · [Side B](https://www.withkeya.com/play/side-b/)

## Run a demo

Use Node.js 24.5 or later with Web Locks support. The supplied builds need no installation or account. In the repository root, run:

```sh
npm start
```

Open [Cutline FM](http://127.0.0.1:8721/), [Field Index](http://127.0.0.1:8722/) and [Side B](http://127.0.0.1:8723/). Use the exact addresses so origin checks match. Stop the three servers with Ctrl+C. The local folder is prebuilt. Use a fresh browser profile with local storage enabled for a clean demo.

1. On the desk, choose **Podcast** and **60 sec**. Press **Check rights**. Cancel to see that there is no new network read. Try again and choose **Allow read**.
2. B1 and A2 cover 22 seconds that cannot move to podcast. B3 and A5 fit the same two gaps. **Hear first edit** jumps just before the first swap. Switch **Original** and **Re-cut** to compare at the same time. The sounds are original synthesized previews.
3. Select **45 sec** to see 41 eligible edits in the Standard editions. The desk ranks them by retained seconds, then total fixture quality. Go back to 60 seconds. Open **Network activity** rows for actual contracts and payloads.
4. Press **Prepare cue sheets** and review both destinations before saving. **Review & seal** asks separately. Cancel, reload, then approve the saved draft. Export the JSON with timings and credits. A new cut leaves the previous entry accessible in **Saved air log**.
5. For a veto, start a new cut. In Field Index choose **Recall A5** and approve. At the desk check the 60-second podcast again. It has no solution. A 45-second edit has 26 solutions. Restore the standard edition in Field Index and check again. Another test is to recall A5 after saving and before sealing. Sealing must stop. Discard the affected drafts and check again.

## How the sites cooperate

```text
                 Cutline FM / producer
                 ↙                  ↘
       Field Index / archivist      Side B / composer
           reviewer                   reviewer
            catalog                    catalog
                 ↘                  ↙
             timing and permission review
               two reversible drafts
                human approval
           read back both → local air log
```

Each of the three independent static roots publishes a two-agent graph, a manifest, named links, declared action schemas and an action bridge. Only the desk coordinates. The two libraries do not call one another. The desk reads the exact published graphs and runs their front agents and reviewers locally. The standard nsDeploy action bridge serves public catalog reads. The separate, scoped cue extension uses an origin-checked frame and a fresh MessageChannel per operation. It accepts a random job ID, edition, distribution channel and clip IDs. It never sees the chat or key.

The desk asks before querying both named libraries, before each pair of draft writes, and before the final readback and append. A missing acknowledgment leaves an uncertain draft. **Inspect sheets** performs reads only. A Web Lock and a fresh comparison prevent a stale tab from sealing a second time. Edition changes between save and readback stop this cut. A seal has no in-app undo. This is browser storage, without a remote transaction coordinator. Clearing site data clears the simulation. This does not acquire rights, synchronize across devices, authenticate publishers, guarantee atomic multi-site commits, or distribute a real program.

## Agents and providers

The deterministic local agent is the default. The chat recognizes bounded commands such as “Check both libraries”, “Prepare sheets” and “Seal this edit”. It uses the same actions as the buttons. For a model, open **Provider settings**, choose an OpenAI-compatible HTTPS base URL and model, then enter a visitor key and press **Use key**. Send only fictional material. That provider receives chat, instructions and tool results and may charge per call. CORS, function calls and streaming chat completions must be supported. Only the provider receives the authorization header. Keys stay in memory. **Clear** cancels pending model requests and clears the session. It cannot recall requests already sent. No automatic fallback. Tools cannot grant consent.

## Rebuild and verify

For an independent rebuild, place [the upstream repository](https://github.com/cognizant-ai-labs/agentic-web) at the indicated sibling directory, or set `OFFICIAL` to its root.

```sh
git clone https://github.com/cognizant-ai-labs/agentic-web.git ../official
git -C ../official checkout 6d14439f0e3c311e83b48ed84ba0fb6fae1d0fb4
npm run build
npm start
```

The build runs the official converter and its `--check` for both profiles. The official conformance checker is in the upstream repository. To check the public desk without a provider account, run `node ../official/conformance/check_site.mjs https://withkeya.com/play/cutline-fm/ --scripted-only`. Repeat with each partner URL. This checks the scripted path only.

## Static hosting

Serve only the contents of these three release roots at their matching destinations.

| Folder | Target base |
| --- | --- |
| release/desk | https://withkeya.com/play/cutline-fm/ |
| release/field | https://www.withkeya.com/play/field-index/ |
| release/score | https://www.withkeya.com/play/side-b/ |

Keep paths, trailing slashes, the www host, bridge folders and .well-known files intact. Both partners are distinct static sites sharing a partner origin. Storage is namespaced. Local testing uses three origins. The two partner roots need to allow framing of their bridge and cue pages by the desk. Avoid frame denial there. Serve JSON files with `Content-Type: application/json` and `Access-Control-Allow-Origin: *`. Serve JS and MJS as JavaScript. Preserve no-referrer behavior. No service worker, server credentials or application backend is required. See [third-party notices](THIRD_PARTY.md).
