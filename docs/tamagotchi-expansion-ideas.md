# Tamagotchi Expansion Ideas

> Captured during the Half-2 hackathon reframe. **These are NOT shipping in v1**
> - we want to keep the care loop simple. This is a parking lot for "if/when we
> have time" ideas, sized so future-me can pick one up cheaply.

Last updated: 2026-05-12 (during the Roost reframe)

---

## Where we are today

The current care surface (`CockCare.sol` + UI on `/cock/[id]/care`):

- 3 daily actions: **FEED** (→ +energy), **GROOM** (→ +mood), **TRAIN** (→ +grit)
- Each action carries an **RPS choice** (rock/paper/scissors) for a small extra boost
- Streak counter increments when all 3 actions are done the same day
- Care fee = 0 MNT
- Stats decay -2/day passively (lazy decay in contract)
- `ReputationSignal` events emit on milestone streaks (7, 14, 30, 100 days)

It's deliberately spare - easy for users to learn in 30 seconds.

## What classic Tamagotchi has that we don't

| Tamagotchi feature | We have it? | Notes |
|---|---|---|
| Hunger meter | ~ish (energy proxy) | OK |
| Mood / happiness | ✓ (mood) | OK |
| Discipline / training | ✓ (grit) | OK |
| Sleep cycles | ✗ | Could be a UI-only flavor (sprite eyes closed at night) |
| Poop / cleanup | ✗ | Easy meme, hard to make meaningful |
| Sickness | ✗ | Worth considering - see below |
| Death from neglect | ✗ | Currently only burns via arena loss |
| Multiple food types | ✗ | Could be items |
| Mini-games | partial (RPS only) | Easy room to add more |
| Evolution / growth stages | ✗ | Heavy lift |
| Breeding | ✗ | Heavy lift |
| Visual state changes | ✗ | Sprite is static regardless of stats - easy fix |

---

## Easy wins (frontend-only, no contract changes)

### 1. Sprite expressions

Render different overlays/eye-states based on current stats:

- `mood < 30` → drooping eyes / frown variant
- `energy < 30` → "zzz" overlay or droopy posture
- `grit < 30` → trembling animation
- All-stats-high → small sparkle/star overlay

Implementation: extend `CockMetadata.sol`-generated SVG output with conditional
overlay tiles, OR layer a CSS/SVG overlay on top in the React layer (zero
contract change). React layer is faster and free.

### 2. Daily login indicator

A small "FEED IS READY ↻" chip when `lastFeedDay < today`. Tiny UX touch, big
return-visit hook. Already have the data (`careData.lastFeedDay`).

### 3. "Today your cock wants..." daily RPS hint

Deterministic-but-rotating prediction shown on the care page:
`Today {Vortex} feels lucky - try ROCK.` (Uses `keccak256(tokenId, dayOfYear)` for
pseudo-randomness, doesn't affect on-chain logic, pure UI flavor.)

### 4. Stat-bar fill animations

When a care action lands, animate the mood/energy/grit bar increment with a
celebratory pulse. CSS-only.

### 5. Streak rewards (UI titles only)

| Days | Title | Visual |
|---|---|---|
| 7 | CONDITIONED FIGHTER | bronze ring around sprite |
| 14 | DISCIPLINED | silver ring |
| 30 | IRON SPUR | gold ring |
| 100 | LEGEND | rainbow border + halo |

Pure UI. Reads `careData.streak`. No contract changes.

---

## Worth contract additions IF we go bigger (each small, isolated)

### 6. Neglect-death

Currently stats decay -2/day forever but nothing bad happens at 0. Add:

```solidity
// CockCare.sol additions
mapping(uint256 => uint40) public floorReachedAt; // when all 3 stats hit 0
uint40 public constant DEATH_GRACE_PERIOD = 7 days;

function isNeglected(uint256 tokenId) public view returns (bool) {
    (uint8 m, uint8 e, uint8 g) = getEffectiveStats(tokenId);
    return m == 0 && e == 0 && g == 0;
}

function reportDead(uint256 tokenId) external {
    require(isNeglected(tokenId), "still alive");
    require(floorReachedAt[tokenId] > 0, "not yet at floor");
    require(block.timestamp >= floorReachedAt[tokenId] + DEATH_GRACE_PERIOD, "grace");
    // Anyone can call. Caller gets a small reward from the cock's locked MNT.
    nft.burnByAuthorized(tokenId); // requires this contract to be authorizedBurner
    emit ReputationSignal(tokenId, "death", "neglect-death", 0, 0);
}
```

~40 lines of new code. Adds a real "lose your cock by neglecting it" stake,
which makes the care loop *matter*. **Strongest candidate for v2.**

### 7. Sickness debuff

Single `uint8 sickness[tokenId]` in CockCare. Goes up if streak breaks, comes
down on care. Affects arena grit-tiebreaker via a view that combines `grit -
sickness`.

```solidity
mapping(uint256 => uint8) public sickness; // 0-100
function effectiveGrit(uint256 tokenId) external view returns (uint8) {
    uint8 g = nft.cocks(tokenId).grit;
    uint8 s = sickness[tokenId];
    return g > s ? g - s : 0;
}
```

Small. Visible. Care → less sick → better arena performance.

### 8. Item shop

Separate `CockItems.sol` ERC-1155 contract. Tokens like:
- **Vitamin** - instant +20 to all stats
- **Premium Feed** - +30 energy, skip cooldown
- **Lucky Charm** - +5 grit in next battle only

User burns item + pays small fee to apply. Heavy lift but classic
Tamagotchi-shop vibe. **Defer until clear demand.**

### 9. Multiple mini-games beyond RPS

Extend `care(tokenId, action, rpsChoice)` to use the `rpsChoice` byte as a
discriminator into multiple games:
- 0x00-0x02 = RPS (current)
- 0x10-0x13 = memory tile match (4 tiles)
- 0x20-0x23 = quick-reaction button press

Frontend handles the game UX, contract just validates `rpsChoice <= 0x33` and
assigns variable boosts. Single-line contract change, big UX win.

---

## Hard / future

### 10. Evolution / growth stages

Egg → Chick → Adult based on level milestones. Sprite tiers. Adds visual
depth and a "watch them grow" narrative. Needs:
- New `getGrowthStage(level)` pure function
- New sprite assets per stage (or programmatic art tiers)
- ~100 lines contract, more art work

### 11. Breeding

Two cocks → produce an egg → new NFT. Big new mechanic. Whole new contract.
Probably should be its own product. **Out of scope for hackathon.**

---

## Recommendation

If hackathon time allows after the Roost reframe and care UI ships:

1. **Add sprite expressions** (#1, frontend-only) - 1 hour, big visible win
2. **Add neglect-death** (#6, contract) - 3 hours, makes care *stakes-meaningful*
3. **Add sickness debuff** (#7, contract) - 2 hours, ties care to arena perf

Everything else: park here, revisit post-hackathon.
