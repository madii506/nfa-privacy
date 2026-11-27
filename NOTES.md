# nfa: deploy notes

The privacy layer for agents, on Helius Solana Privacy Rings. The site is static pages, some Vercel functions in `api/`, and a downloadable agent kit (`kit/`, `nfa-kit.zip`).

## Pages

- `/`: the home page. It has the live 3D hero (the ring draws itself, the crew walks out, heads follow the pointer) and these sections: the leak, a day in the life, what's public, ask it anything (a scripted chat), the rules simulator, the kit, under the hood, the wallet lookup (with 30 days of public activity), the live ring (a clock of the last hour, the 24h chart, derived stats, and an inspector for any ring transaction via `/api/tx`), FAQ, and the closing section with the card maker. Smooth scrolling is Lenis, skipped under reduced motion.
- `/console`: the agent console. An agent key lives in the tab, and the real Privacy Rings SDK gives it a private address. You fund it, then it registers, shields, pays and withdraws, signing everything itself. Your rules apply to every move.
- `/docs`: the kit, MCP setup, the tools, the rules, what's public, and the limits.
- `404`.

## Deploy (Vercel)

1. Upload everything in this folder to a new GitHub repo.
2. Import the repo on Vercel with the **Other** preset. Leave the build settings empty: the pages and bundles are already built.
3. Set the environment variables:

| Variable | What it does |
|---|---|
| `HELIUS_API_KEY` | **Needed for the console's private side.** The ring's indexer and prover only answer keyed requests. The site's relay (`/api/hx`) adds the key on the server, so it never reaches a browser. The key also moves the RPC, the ring stats and the lookup onto Helius. |
| `RPC_URL` | Optional. Any mainnet RPC, tried first. |
| `NFA_CA` | Optional. The coin's address, shown in the closing section only when set. |
| `NFA_X` | Optional. The X link. |
| `NFA_INDEXER_URL`, `NFA_PROVER_URL`, `NFA_RING_PROGRAM` | Optional overrides. |

4. Redeploy after adding variables.
5. Rebuild with `NFA_SITE=https://<domain> sh build.sh`, so the share image (`og:image`) gets an absolute URL.

## Checked here

- All pages at 1440 px and 390 px: no console errors, no CSP violations, no horizontal overflow.
- The console derives an agent's wallet and private address with the real SDK in the browser in about 0.2 s. It matches the Node kit's derivation byte for byte. A payment over a cap is refused before any network call.
- The kit (`nfa.mjs`), tested in Node:
  - It parses keys in every form.
  - Its private address matches the wallet-signature path that wallet apps use.
  - Its hand-signed transactions are identical to the ones `@solana/kit` signs.
  - Its rules (per-payment cap, daily cap, allow list) refuse correctly.
- The MCP server (`mcp.mjs`) lists its six tools, validates input, answers `nfa_whoami`, and refuses a payment over the cap before anything happens.

## Not proven yet

The sandbox can't reach mainnet, so nothing has gone through the ring yet. Once it's live with `HELIUS_API_KEY` set, test in the console in this order:

1. Make an agent.
2. Fund it with 0.02 SOL.
3. Register it.
4. Shield 0.005 SOL.
5. Sync.
6. Withdraw the 0.005 back.

## Local

```
npm install          # or symlink node_modules from another build that has @heliuslabs/zolana, @solana/kit, three, esbuild
sh build.sh          # bundles src/ and rebuilds the pages and the kit zip
npm run dev:sample   # http://localhost:8971 with sample answers, for screenshots only
```
