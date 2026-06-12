# CryptoCocks

Arcade-style on-chain NFT battle game built for the Mantle Turing Test Hackathon.

Live app: https://cryptococks.fun

## What This Repo Contains

This is the public frontend integration repo:

- Next.js 14 app router frontend
- Wagmi + viem wallet and contract reads/writes
- Netlify functions for battle resolution and character chat
- Public ABIs and deployed contract addresses used by the app
- Pixel art and UI assets

The private smart contract workspace is intentionally excluded from this public tree. The frontend connects to deployed contracts through the ABIs in `src/abis/` and addresses in `contracts.json`.

## Tech Stack

- Next.js
- React
- TypeScript
- Wagmi
- viem
- TanStack Query
- Netlify Functions

## Local Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Configuration

Deployed contract addresses live in `contracts.json`. The `"active"` field selects the chain the frontend targets.

Browser-safe RPC pools live in `src/config/rpc-config.json`.

Server-side secrets are not committed. For Netlify functions, configure these in the Netlify dashboard:

- `DEPLOYER_PRIVATE_KEY`
- `GEMINI_API_KEY`
- optional RPC override if needed

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
```

## Public Contract Interface

The app includes ABI JSON files for the deployed contracts because the frontend needs them at runtime. Solidity source, deploy scripts, local validation reports, and private deployment notes are not part of this public repository.
