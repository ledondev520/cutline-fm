# Third-party software

Cutline FM uses selected modules from [Cognizant AI Lab's agentic-web project](https://github.com/cognizant-ai-labs/agentic-web/tree/6d14439f0e3c311e83b48ed84ba0fb6fae1d0fb4), revision 6d14439f0e3c311e83b48ed84ba0fb6fae1d0fb4.

* The unmodified development server in `vendor/serve_site.mjs` is from `skills/agentify-website/scripts`. Its Apache License 2.0 is included in `vendor/LICENSE.txt`.
* The action bridge HTML comes from the upstream template. The selected runtime JavaScript files in each generated site's `runtime/` are unchanged. They include the upstream README (decorative settings glyphs removed) and license, with details of the project's nsDeploy adaptation.
* The build uses the organizer's HOCON converter, discovery generator and conformance tools. These tools are development dependencies. Point `OFFICIAL` at a separate checkout to rebuild.
* The Cutline FM recordings are original procedural signals from `app/sound.mjs`. The clip names, permissions, quality scores and editions are synthetic. No third-party tracks, voices, fonts, recordings or photos are included.

The upstream license covers the upstream components. This package makes no separate grant of rights to the original work.
