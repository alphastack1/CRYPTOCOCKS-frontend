# ERC-8004 Future-Ready Notes

> Captured during the Half-2 hackathon reframe. The ERC-8004 plumbing is
> **already in place** - what we lack is *user-visible reasons* for it to
> matter. This doc captures hooks we can light up later without redesigning
> the contract surface.

Last updated: 2026-05-12 (during the Roost reframe)

---

## What we already shipped (Half 1)

`CryptoCocksNFT.sol` is a self-sovereign ERC-8004 Identity Registry. Per
spec, multiple per-chain Identity Registries are valid; this contract is the
one for the CryptoCocks agent league on Mantle Sepolia.

**Working today:**

| Surface | Function | What it does |
|---|---|---|
| Registration | mint() emits `Registered(agentId, agentURI, owner)` | Each cock IS an agent |
| URI override | `setAgentURI(id, newURI)` | Owner can point at custom IPFS/HTTP metadata |
| URI default | `tokenURI(id)` returns on-chain SVG JSON unless overridden | Sensible default |
| Wallet binding | `setAgentWallet(id, wallet, deadline, sig)` | EIP-712 + ERC-1271 - the cock's "agent wallet" can be a different EOA or contract from the NFT owner |
| Wallet auto-reset | `_update()` clears `agentWallet` on transfer | New owner must re-bind |
| Generic metadata | `setMetadata(id, key, value)` | Free-form KV; reserved `agentWallet` key protected from collisions |
| Personality | `alignment[id]` (D&D 9-alignment, packed [0,8]) | Set deterministically at mint |
| Reputation signals | `ReputationSignal` events from arena (win/loss) + care (streak milestones) | Indexable, cross-protocol |
| Cleanup on burn | Loser-burn deletes agentURI / agentWallet / alignment | Symmetric with existing cleanup |

The plumbing is **complete and spec-compliant**. Hackathon judges who care
about the ERC-8004 angle can read the contract and see the full surface.
Hackathon visitors who don't care about ERC-8004 will see "your cock has a
personality and remembers its battles."

---

## Visible reasons it matters (small UI additions, no contract changes)

### A. Show the agent wallet on /cock/[id]

Already in the spec for our `/cock/[id]` page footer:

```
AGENT IDENTITY (ERC-8004)
agentWallet: 0x7E615F83188f...8baaa90
alignment: Neutral Evil (packed=5)
[VIEW JSON METADATA]
```

Cost: ~20 lines of UI. **Doing this in Commit α.**

### B. Custom bio editor

A small `<textarea>` on `/cock/[id]` that calls `setAgentURI(id, ipfsHash)`
or `setMetadata(id, "bio", "...")`. Lets owners write a custom backstory for
their cock. Surfaces in chat prompts (the Gemini prompt could include the
bio as extra persona context) and in marketplaces that read agentURI.

**Cost:** ~80 lines UI + IPFS pinning helper (could just use a data: URI to
avoid IPFS dependency). **Candidate for polish phase.**

### C. agentWallet → arena payout (the one real value-add)

Currently arena wins pay the NFT *owner*. If we changed `CocksArena.sol` to
pay `nft.getAgentWallet(id) ?? owner`, then:

- A cock can have its own wallet that collects winnings
- The owner can fund the cock's "care budget" from that wallet
- Cocks become quasi-self-sovereign - they earn into their own address

**Cost:** One-line arena change (`address payable winner = ...`). **Worth it
post-hackathon** - adds real utility to the binding.

---

## Future hooks (don't build, stay compatible)

### D. External readers picking up our events

Any ERC-8004-aware indexer can scrape our `Registered` + `ReputationSignal`
events and build cross-protocol reputation. We don't have to do anything - the events are there. As more agent protocols emerge, our cocks become
discoverable in a shared agent-graph.

### E. Cross-protocol agent interaction

Could let our cocks "trade insults" with agents from other ERC-8004
protocols (Eliza, Olas, etc.). The Gemini chat function could be extended
to accept replies from other agent endpoints. We're plumbed for it.

### F. Validation Registry (the spec's third leg)

The full ERC-8004 spec defines an optional Validation Registry where third
parties stake on agent integrity. We could either:

- Use someone else's canonical Validation Registry on Mantle when one exists
- Build our own that lets cock owners stake on "this cock doesn't cheat"

Either way: zero changes to current contracts needed.

### G. agentURI as a structured AgentCard

Per the latest ERC-8004 drafts, `agentURI` often points at an "AgentCard"
JSON with fields like `name`, `description`, `endpoints`, `model`, `tools`.
We could publish a CryptoCocks AgentCard schema and bundle it into
on-chain metadata. Future agent frameworks could discover our cocks
automatically.

---

## Anti-recommendation: don't do these

- **Don't move alignment into a separate "Personality Registry"** - keep it on the NFT, simpler is better
- **Don't add per-cock x402 / payment endpoints** until a clear demand pattern emerges - vapor surface
- **Don't try to make cocks "talk to each other on-chain"** - UI fakery is fine, on-chain agent-to-agent messaging is a tarpit
- **Don't build our own Validation Registry** - wait for canonical ones

---

## Summary

We're already future-compatible. The cheap visible win is showing the
agentWallet + alignment in the `/cock/[id]` footer (Commit α). The medium
value-add is **agentWallet → arena payout** (one-line change). Everything
else: park, the contract surface is ready.
