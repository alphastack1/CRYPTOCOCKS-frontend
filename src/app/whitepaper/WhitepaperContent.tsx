"use client";

import Link from "next/link";

/**
 * CryptoCocks Whitepaper v1.0 - white paper style page.
 *
 * Visual reference: Bitcoin / Tornado Cash / arXiv whitepapers.
 * Cream paper, black serif ink, justified body, hairline rules,
 * sparse use of one muted gold accent. No big decorative elements.
 *
 * PDF export: each major section uses `break-before: page` so that
 * a browser "Save as PDF" yields a properly paginated document with
 * page numbers in the footer.
 */
// Serif stack applied INLINE on .wp-root (and echoed in cssBlock). Inline
// styles take effect the instant the element is parsed, so the body's
// pixel font (.font-snes from the root layout) never gets a frame to paint
// before the trailing <style> block is reached. Kills the FOUT flash.
const WP_SERIF = "var(--font-wp-serif), 'EB Garamond', 'Times New Roman', Times, serif";

export function WhitepaperContent() {
  return (
    <div className="wp-root" style={{ fontFamily: WP_SERIF }}>
      {/* Whitepaper CSS first, so .wp-root rules exist before the browser
          paints the content below it (no flash of the SNES body font). */}
      <style>{cssBlock}</style>
      {/* Top brand band — hidden in print */}
      <header className="wp-header">
        <div className="wp-header-inner">
          <Link href="/" className="wp-back" aria-label="Back to site">
            ◀ BACK
          </Link>
          <span className="wp-brand">CRYPTOCOCKS &middot; WHITEPAPER &middot; v1.0 &middot; MAY 2026</span>
          <button
            type="button"
            className="wp-print"
            onClick={() => typeof window !== "undefined" && window.print()}
            aria-label="Save as PDF"
          >
            SAVE PDF
          </button>
        </div>
      </header>

      <main className="wp-paper">
        {/* ─── Cover (Bitcoin whitepaper style: plain centered title block) ─── */}
        <section className="wp-cover wp-page">
          <h1 className="wp-title">
            CryptoCocks: A Permadeath Cockfighting Game
            <br />
            Where NFT Value Is Earned, Not Bought
          </h1>

          <div className="wp-author-block">
            <p className="wp-author">Alphastack</p>
            <p className="wp-author-meta">cryptococks.fun</p>
            <p className="wp-author-meta">x.com/cryptococks_fun</p>
            <p className="wp-author-meta">v1.0 — May 2026</p>
          </div>

          <p className="wp-cover-abstract">
            <span className="wp-cover-abstract-label">Abstract.</span> In most NFT
            collections, value is decoupled from risk: tokens are minted, then traded
            based on rarity hash or community sentiment. CryptoCocks inverts this. Each
            cock is a destructible ERC-721 token. Each battle locks both fighters&apos;
            bonds against permadeath. A leveled cock cannot be bought; it survived the
            battles in which its locked stake was wagered, and the cocks burned for it
            to reach that level no longer exist. The supply is monotonically deflationary
            in losses. No off-chain server is the source of truth. Level cannot be purchased.
          </p>
        </section>

        {/* ─── Table of contents ─── */}
        <section className="wp-toc wp-page">
          <h2 className="wp-toc-title">Contents</h2>
          <ol className="wp-toc-list">
            <li><a href="#sec-1"><span>1. Where NFT Value Comes From</span><span className="wp-toc-dots" aria-hidden /><span>2</span></a></li>
            <li><a href="#sec-2"><span>2. The Loop</span><span className="wp-toc-dots" aria-hidden /><span>3</span></a></li>
            <li><a href="#sec-3"><span>3. Mint and On-Chain Art</span><span className="wp-toc-dots" aria-hidden /><span>4</span></a></li>
            <li><a href="#sec-4"><span>4. Raise: The Care Loop</span><span className="wp-toc-dots" aria-hidden /><span>5</span></a></li>
            <li><a href="#sec-5"><span>5. Battle: Commit-Reveal Grid Combat</span><span className="wp-toc-dots" aria-hidden /><span>7</span></a></li>
            <li><a href="#sec-6"><span>6. Bet: Parimutuel Pool</span><span className="wp-toc-dots" aria-hidden /><span>9</span></a></li>
            <li><a href="#sec-7"><span>7. Die: Permadeath and the Source of Value</span><span className="wp-toc-dots" aria-hidden /><span>11</span></a></li>
            <li><a href="#sec-8"><span>8. Decentralization and Identity</span><span className="wp-toc-dots" aria-hidden /><span>12</span></a></li>
            <li><a href="#refs"><span>References</span><span className="wp-toc-dots" aria-hidden /><span>13</span></a></li>
          </ol>
        </section>

        {/* ─── §1 ─── */}
        <section id="sec-1" className="wp-page">
          <h2 className="wp-section-heading">1. Where NFT Value Comes From</h2>
          <p>
            The dominant pricing model for PFP and game NFTs reduces to a rarity score: traits are
            rolled at mint, the rarest combinations command secondary-market premiums, and the
            asset&apos;s value is set by collectors trading metadata. The token itself is passive. It
            does not earn its standing.
          </p>
          <p>
            CryptoCocks treats this as a design failure. The system is built around a single
            property:
          </p>
          <blockquote className="wp-pullquote">
            A leveled cock is one whose owner has accepted permadeath risk against another player,
            and won.
          </blockquote>
          <ValueOriginDiagram />
          <p>The properties that follow:</p>
          <table className="wp-table">
            <thead>
              <tr><th>Property</th><th>How it is enforced</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>Levels are non-purchasable</td>
                <td>
                  A cock&apos;s <code>level</code> field is incremented only inside the arena&apos;s
                  resolution path, after a battle in which the opposing cock was burned. There is no
                  admin or shortcut path.
                </td>
              </tr>
              <tr>
                <td>Stake is real</td>
                <td>
                  Mint requires a minimum life bond locked inside the NFT itself. On loss, the
                  loser&apos;s full bond moves to the winner before the burn.
                </td>
              </tr>
              <tr>
                <td>Supply only decreases</td>
                <td>
                  The burn path destroys the token and clears its storage. No mint path re-issues a
                  burned tokenId.
                </td>
              </tr>
              <tr>
                <td>Whales cannot shortcut</td>
                <td>
                  Capital can fund attempts; it cannot manufacture history.
                </td>
              </tr>
            </tbody>
          </table>
          <p>
            A CryptoCock&apos;s level is provenance. It is, in the strictest sense, non-fungible with
            the risk that produced it.
          </p>
        </section>

        {/* ─── §2 ─── */}
        <section id="sec-2" className="wp-page">
          <h2 className="wp-section-heading">2. The Loop</h2>
          <p>
            The system has five stages. Each is a contract subsystem; this section orients the rest
            of the paper.
          </p>
          <LoopDiagram />
          <ul className="wp-list">
            <li><strong>Mint.</strong> A fresh cock is hatched with a name (seed) and a life bond.</li>
            <li><strong>Raise.</strong> The owner cares for the cock daily. Mood, energy, and grit drift.</li>
            <li><strong>Battle.</strong> Two fighters meet in a 4&times;4 commit-reveal grid match.</li>
            <li><strong>Bet.</strong> Spectators wager during the commit window. The pool is parimutuel.</li>
            <li><strong>Die.</strong> The loser is burned. Its bond moves to the winner. The pool pays out. The winner levels up. The cycle restarts.</li>
          </ul>
          <p>
            The remaining sections detail each subsystem and the precise math involved.
          </p>
        </section>

        {/* ─── §3 ─── */}
        <section id="sec-3" className="wp-page">
          <h2 className="wp-section-heading">3. Mint and On-Chain Art</h2>

          <div className="wp-subsection">
          <h3 className="wp-subheading">3.1. Hatch economics</h3>
          <p>
            A mint is a single payable transaction. The transaction value is split into a life
            bond, which is escrowed inside the NFT, and a small protocol fee. A minimum bond is
            enforced at the contract level.
          </p>
          <p>
            The locked bond stays bound to the cock&apos;s tokenId. There is no withdraw path. A cock&apos;s
            bond can only leave by surviving battles long enough that the owner risks it again (and
            wins more), or by losing and being burned.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">3.2. Deterministic on-chain art</h3>
          <p>
            At mint, the cock&apos;s pixel sprite is generated from a single hash:
          </p>
          <Equation number={1}>{`seed_hash = keccak256(abi.encodePacked(seed, tokenId))`}</Equation>
          <p>
            where <code>seed</code> is the alphanumeric name supplied by the minter. The hash is
            partitioned into independent fields and used to index into the launch trait set: ten
            body colors, nine wing colors (constrained to differ from body), thirty headgear
            shapes, three headgear colors, twenty-four backgrounds, and six background patterns.
            The resulting visual space is:
          </p>
          <Equation number={2}>{`N_art = 10 × 9 × 30 × 3 × 24 × 6 = 1,166,400 unique sprites`}</Equation>
          <HashTraitsDiagram />
          <p>
            The SVG is composed on chain at render time. There is no IPFS dependency, no off-chain
            image host, and no metadata server. <code>tokenURI()</code> returns a complete{" "}
            <code>data:application/json;base64,&hellip;</code> blob containing the rendered SVG, the
            cock&apos;s stats, and its attributes. A node operator running the chain can reconstruct
            every cock&apos;s appearance from chain state alone.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">3.3. Identity</h3>
          <p>
            A further deterministic trait is derived at mint, used only for personality flavor (see
            &sect;8):
          </p>
          <Equation number={3}>{`alignment_packed = keccak256(abi.encodePacked(name, tokenId, msg.sender, chainid)) % 9`}</Equation>
          <p>
            <code>alignment_packed</code> is mapped to one of nine D&amp;D classifications (Lawful
            Good through Chaotic Evil). Standard ERC-8004 identity-registry events fire at the same
            time. None of these values affect combat outcomes.
          </p>
          </div>
        </section>

        {/* ─── §4 ─── */}
        <section id="sec-4" className="wp-page">
          <h2 className="wp-section-heading">4. Raise: The Care Loop</h2>
          <p>
            The care system is small and exposed by a single contract method that accepts an action
            (FEED, GROOM, or TRAIN) and a rock-paper-scissors choice.
          </p>
          <p>Three actions, three target stats:</p>
          <ul className="wp-list">
            <li>FEED &rarr; +energy</li>
            <li>GROOM &rarr; +mood</li>
            <li>TRAIN &rarr; +grit</li>
          </ul>
          <p>Each action is gated by a per-day cooldown (UTC day boundaries).</p>

          <div className="wp-subsection">
          <h3 className="wp-subheading">4.1. Decay</h3>
          <p>
            Stats drift downward when uncared for. The contract lazy-evaluates linear decay at
            every read: time since last interaction is multiplied by a decay rate to produce a
            deduction applied uniformly to mood, energy, and grit. A cock left alone long enough
            bottoms out at zero across every stat.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">4.2. The rock-paper-scissors minigame</h3>
          <p>
            Each care call commits the player to one of three RPS moves. The contract resolves
            against a pseudo-random house move drawn from a hash of the call&apos;s context (timestamp,
            sender, monotonic counter). The boost applied to the target stat depends on the
            outcome:
          </p>
          <table className="wp-table">
            <thead>
              <tr><th>Player vs. House</th><th>Outcome</th></tr>
            </thead>
            <tbody>
              <tr><td>Win</td><td>Largest boost</td></tr>
              <tr><td>Tie</td><td>Medium boost</td></tr>
              <tr><td>Loss</td><td>Smallest boost (still positive)</td></tr>
            </tbody>
          </table>
          <p>
            The boost is added to the target stat and capped at 100. The expected value per call is
            positive but bounded; variance compounds across many calls and across the streak
            system.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">4.3. Streak</h3>
          <p>
            A streak counter increments on any day on which the owner completes all three actions.
            The streak resets to one on any day the chain of consecutive full-care days breaks.
            Milestone streaks emit reputation-signal events so off-chain indexers can pick them
            up.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">4.4. The grit cross-over</h3>
          <p>
            The grit stat is the link between the care loop and the combat loop. When a battle&apos;s
            move grid does not produce a collision within the simulation window (see &sect;5.4),
            the contract resolves the fight by a coin flip whose threshold is shifted by grit:
          </p>
          <Equation number={4}>{`eg1 = max(grit1, 50)
eg2 = max(grit2, 50)
threshold = clamp(50 + (eg1 - eg2) / k,  [50 - δ, 50 + δ])
P(P1 wins on tiebreak) = threshold / 100`}</Equation>
          <p>
            where <em>k</em> and <em>δ</em> are protocol parameters chosen so that
            care can shift but never determine the outcome. Under the launch configuration, this
            produces:
          </p>
          <table className="wp-table">
            <thead>
              <tr><th>grit1</th><th>grit2</th><th>P(P1 wins on tiebreak)</th></tr>
            </thead>
            <tbody>
              <tr><td>50</td><td>50</td><td>0.50</td></tr>
              <tr><td>80</td><td>50</td><td>0.56</td></tr>
              <tr><td>100</td><td>50</td><td>0.60 <span className="wp-note">(max advantage)</span></td></tr>
              <tr><td>100</td><td>100</td><td>0.50</td></tr>
              <tr><td>30</td><td>80</td><td>0.44 <span className="wp-note">(P1 disadvantaged)</span></td></tr>
            </tbody>
          </table>
          <GritTiebreakerDiagram />
          <p>
            Grit below 50 does not penalize; the floor protects newly minted cocks from being
            instantly stacked against by long-cared opponents. The ceiling caps any single cock&apos;s
            tiebreaker advantage at a small bounded range, which keeps care a meaningful but not
            deterministic input.
          </p>
          </div>
        </section>

        {/* ─── §5 ─── */}
        <section id="sec-5" className="wp-page">
          <h2 className="wp-section-heading">5. Battle: Commit-Reveal Grid Combat</h2>
          <p>
            The arena is a 4&times;4 cartesian grid. Player 1 starts at (0, 0); Player 2 starts at
            (3, 3). Each player commits to ten secret moves, then both reveal. The contract
            simulates the resulting paths and detects collisions deterministically.
          </p>

          <div className="wp-subsection">
          <h3 className="wp-subheading">5.1. Move encoding</h3>
          <p>
            A single move is one of UP, DOWN, LEFT, or RIGHT. There is no &quot;stay&quot; move. Ten moves
            are packed into a <code>uint32</code>, three bits each, low bit first. This uses 30 of
            32 bits; the remaining two bits are reserved for future move types.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">5.2. Commitment</h3>
          <p>
            A fighter commits by submitting the keccak256 hash of their moves concatenated with a
            32-byte salt:
          </p>
          <Equation number={5}>{`commit = keccak256(abi.encodePacked(uint32 moves, bytes32 salt))`}</Equation>
          <p>
            The salt is chosen by the fighter (typically a random nonce in their wallet&apos;s local
            storage). The contract stores <code>commit</code> only; the plaintext is invisible to
            opponents and observers until reveal.
          </p>
          <p>The salt has two purposes:</p>
          <ol className="wp-list">
            <li>Hide the moves from rainbow-table attacks on the small (&asymp; 10<sup>9</sup>) move space.</li>
            <li>Prevent commit replay across multiple battles by the same player.</li>
          </ol>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">5.3. Reveal</h3>
          <p>
            When both fighters have committed, the contract opens a reveal window. Either fighter
            (or any third party who knows their plaintext, typically the optional keeper bot)
            submits the plaintext and the salt. The contract recomputes the hash and verifies it
            against the stored commit. Each move is then validity-checked to ensure it keeps the
            cock within the grid boundaries.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">5.4. Resolution</h3>
          <p>
            Once both fighters have revealed, the contract simulates the battle on chain. Players
            alternate (P1 on even sub-turns, P2 on odd). On each sub-turn, the active player
            applies their next move; after every move, the contract checks whether the two cocks
            occupy the same cell. The first such collision ends the battle: the cock who just moved
            is the winner. Conceptually: they walked into the other cock&apos;s tile and pecked.
          </p>
          <p>
            If the simulation completes with no collision, the contract falls back to the
            grit-weighted coin flip described in &sect;4.4.
          </p>
          <GridBattleDiagram />

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">5.5. Timeouts</h3>
          <p>
            Two timeouts protect liveness. If only one fighter commits before the commit-phase
            deadline, the committed fighter wins by default. If only one fighter reveals before the
            reveal-phase deadline, the revealed fighter wins. If neither reveals, the contract
            draws a coin flip on <code>block.prevrandao</code>. Either timeout is resolvable by
            anyone, permissionlessly. The optional keeper bot calls these on a short cron, but the
            chain does not depend on it.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">5.6. Transfer lock</h3>
          <p>
            While a cock is in any arena state, its NFT is non-transferable. The NFT contract
            reverts on transfer attempts during battle. This forecloses a class of social attacks:
            an owner cannot sell a cock mid-battle to dump the loss on a buyer.
          </p>
          </div>
        </section>

        {/* ─── §6 ─── */}
        <section id="sec-6" className="wp-page">
          <h2 className="wp-section-heading">6. Bet: Parimutuel Pool</h2>
          <p>
            Spectators wager on either fighter during the betting window. The pool is parimutuel:
            the protocol takes a small cut, both fighters take a fixed share, and the rest is
            distributed proportionally among winning bettors.
          </p>

          <div className="wp-subsection">
          <h3 className="wp-subheading">6.1. Pool windows</h3>
          <p>
            A betting pool opens when the second cock joins a challenge. After both fighters commit
            their moves, the pool&apos;s deadline is shortened to a brief final window. This compresses
            the betting horizon once the battle becomes inevitable.
          </p>
          <p>A minimum bet is enforced to prevent dust spam.</p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">6.2. Settlement math</h3>
          <p>
            On battle resolution, the contract takes a small protocol fee, pays a fixed share to
            each fighter, and leaves the rest as the payout pool <em>P</em>. The payout pool is
            distributed proportionally among winning bettors.
          </p>
          <p>
            For a bettor <em>i</em> who wagered <code>bet_i</code> on the winning side:
          </p>
          <Equation number={6}>{`payout_i = bet_i × P / winningSideTotal`}</Equation>
          <PoolSliceDiagram />
          <p>
            <code>winningSideTotal</code> is the sum of all bets on the winner. The formula is
            monotonic: doubling your bet doubles your payout, and a single bettor&apos;s slice grows as
            other winning bettors slice less of the pie.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">6.3. Worked example</h3>
          <p>
            Suppose a battle&apos;s payout pool is <em>P</em> units, with <em>W</em> units bet on the
            winning side and <em>L</em> units on the losing side. A bettor who wagered <em>b</em> on
            the winning side receives:
          </p>
          <Equation number={7}>{`payout = b × P / W`}</Equation>
          <p>
            Two cases for the same battle, holding <em>P</em> constant and varying the split
            between <em>W</em> and <em>L</em>:
          </p>
          <table className="wp-table">
            <thead>
              <tr>
                <th>Scenario</th><th>W</th><th>L</th><th>b</th><th>payout / P</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Favorite wins (heavy on winner)</td>
                <td>0.700</td><td>0.300</td><td>0.100</td><td>0.143</td>
              </tr>
              <tr>
                <td>Upset (heavy on loser)</td>
                <td>0.300</td><td>0.700</td><td>0.100</td><td>0.333</td>
              </tr>
            </tbody>
          </table>
          <p>
            Parimutuel structure produces real odds-shifting incentives: bettors who pile on the
            favorite collapse their own payout multiplier; underdog bets scale super-linearly as
            long as the underdog wins.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">6.4. Referrals</h3>
          <p>
            If a bettor was referred to a pool by another bettor on the same pool, a small fixed
            percentage of the bettor&apos;s payout routes to the referrer. The referrer must have a
            non-zero bet on the same pool for the referral to qualify; free-riding is foreclosed.
          </p>
          <p>
            This is the system&apos;s intended viral surface. Every battle has a unique URL with an
            automatically generated Open Graph card; sharing it with a referral parameter compounds
            the sharer&apos;s expected return as long as their referred friends win.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">6.5. Edge cases</h3>
          <ul className="wp-list">
            <li>If one side received no bets, all bets are refundable; the contract has nothing to redistribute.</li>
            <li>If a bettor&apos;s referrer never bet on the same pool, the referral split silently does not apply; the bettor takes the full payout.</li>
            <li>Bettor claims are pull-based via separate claim and withdraw steps, which is a standard re-entrancy guard.</li>
          </ul>
          </div>
        </section>

        {/* ─── §7 ─── */}
        <section id="sec-7" className="wp-page">
          <h2 className="wp-section-heading">7. Die: Permadeath and the Source of Value</h2>
          <p>
            When a battle resolves, the losing cock is burned. This is the most important contract
            operation in the system.
          </p>
          <pre className="wp-codeblock">{`burnLoser(loserId, winner):
  ERC-721 token destroyed
  stats, art seed, identity fields cleared
  CockBurned event emitted`}</pre>
          <p>Before the burn, the loser&apos;s full life bond is transferred to the winner&apos;s NFT.</p>
          <BurnTransitionDiagram />
          <p>The cumulative effect on a single battle:</p>
          <table className="wp-table">
            <thead>
              <tr><th>Before</th><th>After</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>Loser owns NFT #L with bond <em>b<sub>L</sub></em></td>
                <td>NFT #L does not exist</td>
              </tr>
              <tr>
                <td>Winner owns NFT #W with bond <em>b<sub>W</sub></em></td>
                <td>Winner owns NFT #W with bond <em>b<sub>W</sub> + b<sub>L</sub></em>, level + 1</td>
              </tr>
              <tr>
                <td>Total live supply: N</td>
                <td>Total live supply: N - 1</td>
              </tr>
              <tr>
                <td>Total bonded value: V</td>
                <td>Total bonded value: V (the loser&apos;s bond moved, it did not vanish)</td>
              </tr>
            </tbody>
          </table>
          <p>A few system-level properties fall out:</p>
          <ol className="wp-list">
            <li>
              <strong>Supply is monotonically deflationary in losses.</strong> No mechanism
              reissues a burned tokenId. The set of live cocks only shrinks via the arena.
            </li>
            <li>
              <strong>Total bonded value is conserved per battle.</strong> Money is not destroyed
              at the protocol level; it is concentrated in the survivors. Levels accumulate where
              stakes accumulate.
            </li>
            <li>
              <strong>Levels cost lives.</strong> A Level-5 cock represents five other cocks that
              no longer exist. The level field is a literal headcount.
            </li>
            <li>
              <strong>There is no whale shortcut.</strong> A wallet can mint many cocks, but it
              cannot reach Level 5 on any of them without putting each through five successful
              battles against opponents willing to commit. Capital accelerates attempts; it does
              not buy provenance.
            </li>
          </ol>
          <blockquote className="wp-pullquote">
            This is what we mean by &quot;value is earned.&quot; We are not making an aesthetic claim. We
            are pointing to a property of the contract.
          </blockquote>
        </section>

        {/* ─── §8 ─── */}
        <section id="sec-8" className="wp-page">
          <h2 className="wp-section-heading">8. Decentralization and Identity</h2>

          <div className="wp-subsection">
          <h3 className="wp-subheading">8.1. What is on chain</h3>
          <table className="wp-table">
            <thead>
              <tr><th>Component</th><th>On chain</th><th>Off chain</th></tr>
            </thead>
            <tbody>
              <tr><td>NFT ownership, level, bond</td><td>&#10003;</td><td></td></tr>
              <tr><td>Pixel art SVG</td><td>&#10003; (rendered in <code>tokenURI()</code>)</td><td></td></tr>
              <tr><td>Move commitments</td><td>&#10003; (<code>keccak256</code> hashes)</td><td></td></tr>
              <tr><td>Move plaintext at reveal</td><td>&#10003;</td><td></td></tr>
              <tr><td>Battle simulation</td><td>&#10003;</td><td></td></tr>
              <tr><td>Betting pool, payouts</td><td>&#10003;</td><td></td></tr>
              <tr><td>Care state, stat decay</td><td>&#10003; (lazy-computed)</td><td></td></tr>
              <tr><td>Frontend</td><td></td><td>&#10003; (replaceable)</td></tr>
              <tr><td>Reveal keeper bot</td><td></td><td>&#10003; (optional; timeout resolution is permissionless)</td></tr>
              <tr><td>Personality chat replies</td><td></td><td>&#10003; (flavor only; canned fallback)</td></tr>
            </tbody>
          </table>
          <ArchitectureDiagram />
          <p>
            The frontend can be replaced. The keeper bot can be replaced or removed. The chat
            function has zero effect on game mechanics. The chain is the source of truth.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">8.2. ERC-8004 identity</h3>
          <p>
            The NFT contract is a self-sovereign ERC-8004 Identity Registry. Each minted cock is
            simultaneously an ERC-721 NFT and a spec-compliant ERC-8004 agent. The contract exposes
            the registry&apos;s standard surface: agentURI overrides, agentWallet binding (EIP-712
            signed, with ERC-1271 fallback for contract wallets), free-form key-value metadata, and
            reputation-signal events emitted on every battle outcome and on care streak milestones.
          </p>
          <p>
            The identity surface is real and indexable. It is not load-bearing for the game itself;
            the cocks remain playable if no off-chain reader ever picks the events up. The identity
            layer is forward compatibility for cross-protocol agent graphs.
          </p>

          </div>
          <div className="wp-subsection">
          <h3 className="wp-subheading">8.3. Personality</h3>
          <p>
            At mint, each cock is assigned one of nine D&amp;D alignments (Lawful Good through
            Chaotic Evil) derived from the mint hash. The alignment is visible in metadata and used
            to seed the personality of off-chain chat replies on the frontend. It has no mechanical
            effect on combat.
          </p>
          </div>
        </section>

        {/* ─── References ─── */}
        <section id="refs" className="wp-page">
          <h2 className="wp-section-heading">References</h2>
          <ol className="wp-references">
            <li>ERC-721. Non-Fungible Token Standard.</li>
            <li>ERC-8004. Trustless Agents (draft).</li>
            <li>EIP-712. Typed structured data hashing and signing.</li>
            <li>ERC-1271. Standard signature validation for contracts.</li>
            <li>Mantle Network documentation.</li>
          </ol>

          <p className="wp-colophon">
            All bets are final. Losers burn forever. Play responsibly.
          </p>
        </section>
      </main>
    </div>
  );
}

/* ───────────────── Visual primitives ───────────────── */

/** Common SVG style props. Pure B&W — italic alone carries emphasis, no gray. */
const INK = "#000000";
const FAINT = "#000000";  // flattened to ink for Bitcoin-paper register
const GOLD = "#000000";   // legacy alias
const SERIF = "'EB Garamond', 'Times New Roman', Times, serif";
const MONO = "'JetBrains Mono', 'Courier New', monospace";

function ValueOriginDiagram() {
  // Two parallel value-origin models, side by side.
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rarity model versus CryptoCocks model: where value originates">
        <defs>
          <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={INK} />
          </marker>
        </defs>
        {/* Column headers — italic small-caps style */}
        <text x="140" y="24" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontStyle="italic" fill={FAINT}>The rarity model</text>
        <text x="420" y="24" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontStyle="italic" fill={FAINT}>CryptoCocks</text>
        {/* Hairline center divider */}
        <line x1="280" y1="40" x2="280" y2="240" stroke={FAINT} strokeWidth="0.4" />
        {/* LEFT side - rarity model */}
        <rect x="50" y="52" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="140" y="76" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>NFT minted (passive)</text>
        <line x1="140" y1="92" x2="140" y2="112" stroke={INK} strokeWidth="0.6" markerEnd="url(#arr2)" />
        <rect x="50" y="118" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="140" y="142" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>Rare trait rolled</text>
        <line x1="140" y1="158" x2="140" y2="178" stroke={INK} strokeWidth="0.6" markerEnd="url(#arr2)" />
        <rect x="50" y="184" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="140" y="206" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>Traders set the price</text>
        <text x="140" y="220" textAnchor="middle" fontFamily={SERIF} fontSize="11" fontStyle="italic" fill={FAINT}>value is external</text>
        {/* RIGHT side - CryptoCocks */}
        <rect x="330" y="52" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="420" y="76" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>NFT minted with bond</text>
        <line x1="420" y1="92" x2="420" y2="112" stroke={INK} strokeWidth="0.6" markerEnd="url(#arr2)" />
        <rect x="330" y="118" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="420" y="138" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>Battle survived;</text>
        <text x="420" y="153" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>opponent burned</text>
        <line x1="420" y1="158" x2="420" y2="178" stroke={INK} strokeWidth="0.6" markerEnd="url(#arr2)" />
        <rect x="330" y="184" width="180" height="40" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="420" y="206" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>Bond + level + history</text>
        <text x="420" y="220" textAnchor="middle" fontFamily={SERIF} fontSize="11" fontStyle="italic" fill={FAINT}>value is internal</text>
      </svg>
      <figcaption className="wp-figcaption">
        Figure 1. Where value originates. In the rarity model the NFT is a passive index of trait-roll luck and value is set externally by trader consensus. In CryptoCocks the NFT accumulates bond, level, and battle history internally; the cock&apos;s value is what its contract storage already contains.
      </figcaption>
    </figure>
  );
}

function HashTraitsDiagram() {
  // Bit-window decomposition of seed_hash into 6 trait fields.
  const windows = [
    { label: "body", count: "10", x: 30, w: 70 },
    { label: "wing", count: "9", x: 110, w: 70 },
    { label: "headgear", count: "30", x: 190, w: 80 },
    { label: "hg color", count: "3", x: 280, w: 60 },
    { label: "background", count: "24", x: 350, w: 80 },
    { label: "pattern", count: "6", x: 440, w: 70 },
  ];
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Hash decomposition into trait fields">
        <defs>
          <marker id="arr3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={INK} />
          </marker>
        </defs>
        {/* Source */}
        <text x="280" y="22" textAnchor="middle" fontFamily={MONO} fontSize="11" fill={INK}>keccak256(name, tokenId)</text>
        {/* The hash bar */}
        <rect x="30" y="38" width="500" height="32" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="280" y="58" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>256-bit hash</text>
        {/* Bit-window separators */}
        {windows.slice(0, -1).map((w, i) => {
          const x = w.x + w.w;
          return <line key={i} x1={x} y1="38" x2={x} y2="70" stroke={INK} strokeWidth="0.4" />;
        })}
        {/* Drop lines + field boxes */}
        {windows.map((w) => {
          const cx = w.x + w.w / 2;
          return (
            <g key={w.label}>
              <line x1={cx} y1="70" x2={cx} y2="92" stroke={INK} strokeWidth="0.5" markerEnd="url(#arr3)" />
              <rect x={w.x + 4} y="98" width={w.w - 8} height="46" fill="none" stroke={INK} strokeWidth="0.6" />
              <text x={cx} y="116" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>{w.label}</text>
              <text x={cx} y="134" textAnchor="middle" fontFamily={SERIF} fontSize="14" fontWeight="500" fill={INK} style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>{w.count}</text>
            </g>
          );
        })}
        {/* Product line */}
        <line x1="60" y1="170" x2="500" y2="170" stroke={INK} strokeWidth="0.4" />
        <text x="280" y="192" textAnchor="middle" fontFamily={SERIF} fontSize="14" fill={INK}>
          <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>10</tspan> × <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>9</tspan> × <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>30</tspan> × <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>3</tspan> × <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>24</tspan> × <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>6</tspan> = <tspan fontStyle="italic">1,166,400</tspan>
        </text>
        <text x="280" y="210" textAnchor="middle" fontFamily={SERIF} fontSize="11" fontStyle="italic" fill={FAINT}>unique sprites under the launch trait set</text>
      </svg>
      <figcaption className="wp-figcaption">
        Figure 3. Deterministic art derivation. A single hash is partitioned into six independent bit windows; each window indexes a trait field. The Cartesian product gives the rendered visual space.
      </figcaption>
    </figure>
  );
}

function GritTiebreakerDiagram() {
  // Number line 40-60 with three threshold markers.
  const xFor = (t: number) => 60 + ((t - 40) / 20) * 440;
  const cases = [
    { t: 50, label: "fair coin (50 vs 50)", y: 110 },
    { t: 56, label: "moderate (80 vs 50)", y: 150 },
    { t: 60, label: "maximum (100 vs 50)", y: 190 },
  ];
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tiebreaker threshold versus grit advantage">
        {/* Range labels */}
        <text x="60" y="30" textAnchor="start" fontFamily={SERIF} fontSize="12" fontStyle="italic" fill={FAINT}>floor</text>
        <text x="500" y="30" textAnchor="end" fontFamily={SERIF} fontSize="12" fontStyle="italic" fill={FAINT}>ceiling</text>
        {/* Axis */}
        <line x1="60" y1="62" x2="500" y2="62" stroke={INK} strokeWidth="0.6" />
        {/* Ticks every 5 */}
        {[40, 45, 50, 55, 60].map((t) => (
          <g key={t}>
            <line x1={xFor(t)} y1="58" x2={xFor(t)} y2="66" stroke={INK} strokeWidth="0.5" />
            <text x={xFor(t)} y="50" textAnchor="middle" fontFamily={SERIF} fontSize="11" fill={INK} style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>{t}</text>
          </g>
        ))}
        {/* Center mark (fair) — subtle gold tick */}
        <line x1={xFor(50)} y1="56" x2={xFor(50)} y2="68" stroke={GOLD} strokeWidth="1" />
        {/* Threshold markers */}
        {cases.map((c) => (
          <g key={c.label}>
            <line x1={xFor(c.t)} y1="62" x2={xFor(c.t)} y2={c.y} stroke={INK} strokeWidth="0.4" strokeDasharray="1.5 2.5" />
            <circle cx={xFor(c.t)} cy={c.y} r="2.5" fill={INK} />
            <text x={xFor(c.t) + 12} y={c.y + 4} fontFamily={SERIF} fontSize="12" fill={INK}>
              P(<tspan fontStyle="italic">P</tspan>1 wins) = <tspan style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>{(c.t / 100).toFixed(2)}</tspan>
            </text>
            <text x={xFor(c.t) + 12} y={c.y + 19} fontFamily={SERIF} fontSize="11" fontStyle="italic" fill={FAINT}>{c.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="wp-figcaption">
        Figure 4. Care&apos;s effect on the tiebreaker. The grit-floor protects new cocks; the clamp keeps any single fighter&apos;s advantage bounded to ±10 percentage points around the fair coin flip.
      </figcaption>
    </figure>
  );
}

function GridBattleDiagram() {
  // 4x4 grid with P1 at (0,0), P2 at (3,3), example paths, collision at (2,1).
  const cell = 50;
  const ox = 180;
  const oy = 38;
  const cx = (col: number) => ox + col * cell + cell / 2;
  const cy = (row: number) => oy + row * cell + cell / 2;
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="4x4 grid showing P1 and P2 paths colliding at cell (2,1)">
        <defs>
          <marker id="arr5a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={INK} />
          </marker>
        </defs>
        {/* Grid */}
        {Array.from({ length: 5 }).map((_, i) => (
          <g key={i}>
            <line x1={ox + i * cell} y1={oy} x2={ox + i * cell} y2={oy + 4 * cell} stroke={INK} strokeWidth="0.4" />
            <line x1={ox} y1={oy + i * cell} x2={ox + 4 * cell} y2={oy + i * cell} stroke={INK} strokeWidth="0.4" />
          </g>
        ))}
        {/* P1 path (right, right, down) */}
        <polyline
          points={`${cx(0)},${cy(0)} ${cx(1)},${cy(0)} ${cx(2)},${cy(0)} ${cx(2)},${cy(1)}`}
          fill="none" stroke={INK} strokeWidth="0.8" markerEnd="url(#arr5a)"
        />
        {/* P2 path (up, up, left) — dashed */}
        <polyline
          points={`${cx(3)},${cy(3)} ${cx(3)},${cy(2)} ${cx(3)},${cy(1)} ${cx(2)},${cy(1)}`}
          fill="none" stroke={INK} strokeWidth="0.8" strokeDasharray="3 2.5" markerEnd="url(#arr5a)"
        />
        {/* Start cells: subtle dot under label */}
        <circle cx={cx(0)} cy={cy(0)} r="11" fill={INK} opacity="0.06" />
        <circle cx={cx(3)} cy={cy(3)} r="11" fill={INK} opacity="0.06" />
        <text x={cx(0)} y={cy(0) + 4} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="13" fontWeight="500" fill={INK}>P1</text>
        <text x={cx(3)} y={cy(3) + 4} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="13" fontWeight="500" fill={INK}>P2</text>
        {/* Collision marker — gold accent */}
        <circle cx={cx(2)} cy={cy(1)} r="11" fill={GOLD} opacity="0.18" />
        <text x={cx(2)} y={cy(1) + 5} textAnchor="middle" fontFamily={SERIF} fontWeight="500" fontSize="16" fill={INK}>×</text>
        {/* Coordinate labels (axis) — italic */}
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <text x={cx(i)} y={oy - 6} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="10" fill={FAINT} style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>{i}</text>
            <text x={ox - 8} y={cy(i) + 3} textAnchor="end" fontFamily={SERIF} fontStyle="italic" fontSize="10" fill={FAINT} style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>{i}</text>
          </g>
        ))}
        {/* Legend (right of grid) */}
        <g transform="translate(410, 76)">
          <line x1="0" y1="0" x2="28" y2="0" stroke={INK} strokeWidth="0.8" />
          <text x="36" y="4" fontFamily={SERIF} fontSize="12" fill={INK}>P1 path</text>
          <line x1="0" y1="22" x2="28" y2="22" stroke={INK} strokeWidth="0.8" strokeDasharray="3 2.5" />
          <text x="36" y="26" fontFamily={SERIF} fontSize="12" fill={INK}>P2 path</text>
          <circle cx="14" cy="44" r="6" fill={GOLD} opacity="0.18" />
          <text x="36" y="48" fontFamily={SERIF} fontSize="12" fill={INK}>collision</text>
          <text x="0" y="76" fontFamily={SERIF} fontSize="10.5" fontStyle="italic" fill={FAINT}>winner = who</text>
          <text x="0" y="90" fontFamily={SERIF} fontSize="10.5" fontStyle="italic" fill={FAINT}>moved last</text>
        </g>
      </svg>
      <figcaption className="wp-figcaption">
        Figure 5. A worked example of grid combat. P1 commits R·R·D, reaching (2,1) at sub-turn 4. P2 commits U·U·L; their third move steps into (2,1) at sub-turn 5 and the collision check fires. P2 wins.
      </figcaption>
    </figure>
  );
}

function PoolSliceDiagram() {
  const total = 480;
  const ox = 40;
  const slices = [
    { label: "0.2%", caption: "protocol fee", w: 0.002 * total },
    { label: "6.9%", caption: "fighter 1", w: 0.069 * total, hashed: true },
    { label: "6.9%", caption: "fighter 2", w: 0.069 * total, hashed: true },
    { label: "86%",  caption: "payout pool", w: 0.860 * total },
  ];
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 215" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pool composition and payout flow">
        <defs>
          <pattern id="poolHash" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="4" stroke={INK} strokeWidth="0.4" />
          </pattern>
        </defs>
        <text x="280" y="22" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={FAINT}>Total betting pool, by share</text>
        {/* Slice bar */}
        {(() => {
          let cursor = ox;
          return slices.map((s) => {
            const x = cursor;
            cursor += s.w;
            return (
              <g key={s.caption}>
                <rect x={x} y="44" width={s.w} height="38" fill={s.hashed ? "url(#poolHash)" : "none"} stroke={INK} strokeWidth="0.6" />
                {s.w > 30 && (
                  <text x={x + s.w / 2} y="68" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontWeight="500" fill={INK} style={{ fontFeatureSettings: "'lnum' 1, 'tnum' 1" }}>
                    {s.label}
                  </text>
                )}
              </g>
            );
          });
        })()}
        {/* Captions BELOW slice bar */}
        {(() => {
          let c = ox;
          return slices.map((s) => {
            const x = c;
            c += s.w;
            return (
              <text key={s.caption + "cap"} x={x + s.w / 2} y="98" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>
                {s.caption}
              </text>
            );
          });
        })()}
        {/* Payout pool subdivides into proportional bettor slivers */}
        <g transform="translate(0, 168)">
          {(() => {
            const px = ox + (slices[0].w + slices[1].w + slices[2].w);
            const pw = slices[3].w;
            const split = [0.5, 0.3, 0.2];
            let cur = px;
            return split.map((s, i) => {
              const w = s * pw;
              const x = cur;
              cur += w;
              return (
                <g key={i}>
                  <rect x={x} y="0" width={w} height="14" fill="none" stroke={INK} strokeWidth="0.5" />
                  <text x={x + w / 2} y="10" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="10" fill={INK}>
                    bettor {i + 1}
                  </text>
                </g>
              );
            });
          })()}
        </g>
        {/* Connector lines from payout pool down to bettor slivers */}
        <line x1={ox + (slices[0].w + slices[1].w + slices[2].w)} y1="116" x2={ox + (slices[0].w + slices[1].w + slices[2].w)} y2="166" stroke={FAINT} strokeWidth="0.3" />
        <line x1={ox + total} y1="116" x2={ox + total} y2="166" stroke={FAINT} strokeWidth="0.3" />
        <text x={ox + (slices[0].w + slices[1].w + slices[2].w) + slices[3].w / 2} y="148" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>
          split proportional to each winning bet
        </text>
      </svg>
      <figcaption className="wp-figcaption">
        Figure 6. Settlement composition. The protocol takes 0.2%; each fighter receives a fixed 6.9% rake; the remaining 86% becomes the payout pool, split proportionally among bets on the winning side.
      </figcaption>
    </figure>
  );
}

function BurnTransitionDiagram() {
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 230" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Burn transition: before and after a battle resolution">
        <defs>
          <marker id="arr7" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={INK} />
          </marker>
        </defs>
        {/* Headers */}
        <text x="125" y="22" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="13" fill={FAINT}>before</text>
        <text x="435" y="22" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="13" fill={FAINT}>after</text>
        {/* BEFORE: two NFTs */}
        <rect x="30" y="40" width="84" height="86" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="72" y="60" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontWeight="500" fill={INK}>NFT <tspan fontStyle="italic">#L</tspan></text>
        <text x="72" y="86" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>bond <tspan fontStyle="italic">b<tspan dy="2" fontSize="9">L</tspan></tspan></text>
        <text x="72" y="110" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>loser</text>
        <rect x="138" y="40" width="84" height="86" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="180" y="60" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontWeight="500" fill={INK}>NFT <tspan fontStyle="italic">#W</tspan></text>
        <text x="180" y="82" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>bond <tspan fontStyle="italic">b<tspan dy="2" fontSize="9">W</tspan></tspan></text>
        <text x="180" y="100" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>level <tspan fontStyle="italic">n</tspan></text>
        {/* Arrow across (resolution) */}
        <line x1="238" y1="83" x2="324" y2="83" stroke={INK} strokeWidth="0.6" markerEnd="url(#arr7)" />
        <text x="281" y="72" textAnchor="middle" fontFamily={MONO} fontSize="10" fill={INK}>_finalizeBattle()</text>
        <text x="281" y="100" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>burn · transfer · levelUp</text>
        {/* AFTER: winner with combined bond, loser gone */}
        <rect x="338" y="40" width="84" height="86" fill="none" stroke={FAINT} strokeWidth="0.4" strokeDasharray="3 3" />
        <text x="380" y="82" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={FAINT}>#L</text>
        <text x="380" y="100" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>burned</text>
        <rect x="446" y="40" width="84" height="86" fill="none" stroke={INK} strokeWidth="0.6" />
        <text x="488" y="60" textAnchor="middle" fontFamily={SERIF} fontSize="13" fontWeight="500" fill={INK}>NFT <tspan fontStyle="italic">#W</tspan></text>
        <text x="488" y="82" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>bond <tspan fontStyle="italic">b<tspan dy="2" fontSize="9">W</tspan>+ b<tspan dy="2" fontSize="9">L</tspan></tspan></text>
        <text x="488" y="100" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>level <tspan fontStyle="italic">n + 1</tspan></text>
        {/* System-level invariants */}
        <line x1="30" y1="156" x2="530" y2="156" stroke={INK} strokeWidth="0.3" />
        <text x="280" y="174" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={FAINT}>system invariants per battle</text>
        <text x="280" y="194" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>supply: <tspan fontStyle="italic">N</tspan> → <tspan fontStyle="italic">N</tspan> − 1</text>
        <text x="280" y="212" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>Σ bonds: <tspan fontStyle="italic">V</tspan> → <tspan fontStyle="italic">V</tspan> &nbsp;<tspan fontStyle="italic" fill={FAINT}>(conserved)</tspan></text>
      </svg>
      <figcaption className="wp-figcaption">
        Figure 7. State transition through a battle. The loser&apos;s bond is moved into the winner&apos;s NFT before the loser is burned; the level field is incremented. Total live supply strictly decreases; total bonded value across surviving cocks is conserved.
      </figcaption>
    </figure>
  );
}

function ArchitectureDiagram() {
  // Layered diagram: on-chain (source of truth) vs off-chain (replaceable surfaces).
  const offChain = [
    { x: 50, label: "Frontend" },
    { x: 200, label: "Keeper bot" },
    { x: 350, label: "Chat replies" },
  ];
  const onChain = [
    { x: 50, label: "NFT · bond · level" },
    { x: 200, label: "Battle simulation" },
    { x: 350, label: "Betting · payouts" },
  ];
  return (
    <figure className="wp-figure">
      <svg className="wp-loop-svg" viewBox="0 0 560 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="On-chain vs off-chain architecture">
        {/* Off-chain band (top) — dashed = replaceable */}
        <rect x="30" y="32" width="500" height="80" fill="none" stroke={FAINT} strokeWidth="0.5" strokeDasharray="3 3" />
        <text x="36" y="24" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={FAINT}>off-chain · replaceable</text>
        {offChain.map((it) => (
          <g key={it.label}>
            <rect x={it.x} y="58" width="140" height="36" fill="none" stroke={INK} strokeWidth="0.6" />
            <text x={it.x + 70} y="81" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>{it.label}</text>
          </g>
        ))}
        {/* Arrows between layers — both directions imply reads/writes */}
        {[120, 270, 420].map((x, i) => (
          <g key={i}>
            <line x1={x - 4} y1="100" x2={x - 4} y2="140" stroke={FAINT} strokeWidth="0.4" />
            <line x1={x + 4} y1="100" x2={x + 4} y2="140" stroke={FAINT} strokeWidth="0.4" />
          </g>
        ))}
        <text x="280" y="128" textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill={FAINT}>
          reads · writes
        </text>
        {/* On-chain band (bottom) — solid = source of truth */}
        <rect x="30" y="144" width="500" height="80" fill="none" stroke={INK} strokeWidth="0.8" />
        <text x="36" y="222" fontFamily={SERIF} fontStyle="italic" fontSize="12" fill={INK}>on-chain · source of truth</text>
        {onChain.map((it) => (
          <g key={it.label}>
            <rect x={it.x} y="158" width="140" height="36" fill="none" stroke={INK} strokeWidth="0.6" />
            <text x={it.x + 70} y="181" textAnchor="middle" fontFamily={SERIF} fontSize="13" fill={INK}>{it.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="wp-figcaption">
        Figure 8. Decentralization stack. The chain is the source of truth: NFT state, the battle simulation, and the betting math all run there. Off-chain surfaces (frontend, keeper bot, chat replies) are observers — they can be replaced or removed without affecting game state.
      </figcaption>
    </figure>
  );
}

/** Display equation with a right-aligned label like (1), (2), ... */
function Equation({ number, children }: { number: number | string; children: React.ReactNode }) {
  return (
    <div className="wp-equation">
      <pre className="wp-formula">{children}</pre>
      <span className="wp-eqno">({number})</span>
    </div>
  );
}

function LoopDiagram() {
  const stages = ["Mint", "Raise", "Battle", "Bet", "Die"];
  return (
    <figure className="wp-figure">
      <svg
        className="wp-loop-svg"
        viewBox="0 0 560 140"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="The CryptoCocks loop: Mint, Raise, Battle, Bet, Die, cycle"
      >
        <defs>
          <marker
            id="arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" fill={INK} />
          </marker>
        </defs>
        {stages.map((s, i) => {
          const x = 30 + i * 110;
          const y = 70;
          return (
            <g key={s}>
              <rect
                x={x}
                y={y - 22}
                width={84}
                height={44}
                fill="none"
                stroke={INK}
                strokeWidth={0.6}
              />
              <text
                x={x + 42}
                y={y + 6}
                textAnchor="middle"
                fontFamily={SERIF}
                fontSize="14"
                fontWeight="400"
                fill={INK}
              >
                {s}
              </text>
              {i < stages.length - 1 && (
                <line
                  x1={x + 84}
                  y1={y}
                  x2={x + 110}
                  y2={y}
                  stroke={INK}
                  strokeWidth="0.7"
                  markerEnd="url(#arrow)"
                />
              )}
            </g>
          );
        })}
        {/* Return arc: Die → Mint */}
        <path
          d="M 472 48 C 472 14, 72 14, 72 48"
          fill="none"
          stroke={INK}
          strokeWidth="0.5"
          strokeDasharray="2 3"
          markerEnd="url(#arrow)"
        />
      </svg>
      <figcaption className="wp-figcaption">
        Figure 2. The five stages. Each is a contract subsystem; the loop closes when a burn frees up MNT for fresh hatches.
      </figcaption>
    </figure>
  );
}

const cssBlock = `
.wp-root {
  background: #ffffff;
  color: #000;
  min-height: 100vh;
  /* var(--font-wp-serif) is loaded by next/font in page.tsx (EB Garamond). */
  font-family: var(--font-wp-serif), 'EB Garamond', 'Times New Roman', Times, serif;
  font-size: 15.5px;
  line-height: 1.5;
  font-feature-settings: "kern" 1, "liga" 1;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

/* ─── Brand band (screen only — hidden in print) ─── */
.wp-header {
  background: #000;
  color: #fff;
  border-bottom: 1px solid #333;
  position: sticky;
  top: 0;
  z-index: 10;
}
.wp-header-inner {
  max-width: 820px;
  margin: 0 auto;
  padding: 10px 24px;
  display: grid;
  grid-template-columns: 60px 1fr 80px;
  align-items: center;
  font-family: 'Press Start 2P', 'Courier New', monospace;
}
.wp-back {
  font-size: 10px;
  letter-spacing: 0.15em;
  color: #fff;
  text-decoration: none;
  font-weight: 900;
}
.wp-back:hover { color: #ccc; }
.wp-brand {
  font-size: 9px;
  letter-spacing: 0.3em;
  text-align: center;
  color: #999;
}
.wp-print {
  font-family: 'Press Start 2P', 'Courier New', monospace;
  font-size: 9px;
  letter-spacing: 0.15em;
  background: transparent;
  border: 1px solid #fff;
  color: #fff;
  padding: 5px 10px;
  cursor: pointer;
  text-align: center;
}
.wp-print:hover { background: #fff; color: #000; }

/* ─── Page ─── single column width, applied to ALL content blocks so
        cover, abstract, TOC, and body share the same left/right edges. */
.wp-paper {
  max-width: 620px;
  margin: 0 auto;
  padding: 48px 24px 64px;
  position: relative;
  hyphens: auto;
  -webkit-hyphens: auto;
  text-align: justify;
  text-justify: inter-word;
}
.wp-page {
  margin-bottom: 24px;
}

/* ─── Cover (Bitcoin whitepaper style: title + author + abstract
        flow as a header block above the body, no isolated cover page) ─── */
.wp-cover {
  padding: 48px 0 0;
  text-align: center;
}
.wp-title {
  font-family: var(--font-wp-serif), 'EB Garamond', 'Times New Roman', Times, serif;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0;
  margin: 0 0 20px;
  color: #000;
  text-align: center;
  /* Inherits column width from .wp-paper — no nested max-width */
}
.wp-author-block {
  text-align: center;
  margin: 0 0 20px;
}
.wp-author {
  font-family: var(--font-wp-serif), 'EB Garamond', 'Times New Roman', Times, serif;
  font-size: 13px;
  font-weight: 400;
  margin: 0 0 1px;
  color: #000;
  letter-spacing: 0;
}
.wp-author-meta {
  font-family: var(--font-wp-serif), 'EB Garamond', 'Times New Roman', Times, serif;
  font-size: 12px;
  color: #000;
  margin: 0 0 1px;
  letter-spacing: 0;
}
.wp-cover-abstract {
  text-align: justify;
  font-size: 13.5px;
  line-height: 1.5;
  margin: 0;
  hyphens: auto;
  -webkit-hyphens: auto;
  color: #000;
  /* Inherits column width — same left/right as body */
}
.wp-cover-abstract-label {
  font-weight: 700;
  font-style: normal;
  color: #000;
}
/* Legacy classes neutralized */
.wp-version,
.wp-cover-mark,
.wp-cover-rule,
.wp-subtitle {
  display: none;
}

/* ─── Table of contents ─── */
.wp-toc {
  margin: 36px 0 24px;
  text-align: left;
  /* Inherits column width */
}
.wp-toc-title {
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 14px;
  font-weight: 700;
  margin: 0 0 16px;
  text-align: center;
  color: #000;
}
.wp-toc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  /* Inherits column width */
}
.wp-toc-list li { margin: 0; padding: 0; }
.wp-toc-list a {
  display: flex;
  align-items: baseline;
  gap: 6px;
  color: #000;
  text-decoration: none;
  padding: 2px 0;
  font-size: 13.5px;
}
.wp-toc-list a:hover { color: #444; }
.wp-toc-list a > span:first-child { flex: 0 0 auto; }
.wp-toc-list a > span:last-child {
  flex: 0 0 auto;
  color: #000;
  font-feature-settings: "tnum" 1, "lnum" 1;
}
.wp-toc-dots {
  flex: 1 1 auto;
  border-bottom: 1px dotted #666;
  margin: 0 6px 4px;
}

/* ─── Section headings (Bitcoin paper style — plain bold serif) ─── */
.wp-section-heading {
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 15px;
  font-weight: 700;
  color: #000;
  margin: 24px 0 8px;
  letter-spacing: 0;
  text-align: left;
  line-height: 1.3;
}
.wp-subheading {
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 14px;
  font-weight: 700;
  font-style: normal;
  color: #000;
  margin: 16px 0 6px;
  text-align: left;
  letter-spacing: 0;
}

/* ─── Body ─── */
.wp-paper p {
  margin: 0 0 10px;
}
.wp-list {
  margin: 0 0 12px;
  padding-left: 24px;
  text-align: left;
}
.wp-list li {
  margin: 0 0 4px;
}
.wp-list li::marker {
  color: #000;
}

/* Pull quote — plain indented italic block, no border */
.wp-pullquote {
  margin: 12px 36px;
  padding: 0;
  border: 0;
  font-style: italic;
  color: #000;
  font-size: 14.5px;
  line-height: 1.5;
  text-align: left;
}

/* ─── Code / formulas ─── */
.wp-codeblock,
.wp-formula {
  font-family: var(--font-wp-mono), 'JetBrains Mono', 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.5;
  background: transparent;
  border: 0;
  padding: 6px 0;
  margin: 10px 0 14px;
  overflow-x: auto;
  white-space: pre;
  color: #000;
  text-align: left;
  font-feature-settings: "liga" 0;
}

/* Numbered display equation: formula centered with right-aligned (n) label. */
.wp-equation {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 16px;
  margin: 12px 0 16px;
  padding: 0;
}
.wp-equation .wp-formula {
  border: 0;
  margin: 0;
  padding: 4px 0;
  text-align: center;
  background: transparent;
}
.wp-equation .wp-eqno {
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 13px;
  color: #000;
  font-style: normal;
  padding-right: 4px;
  white-space: nowrap;
}

code {
  font-family: var(--font-wp-mono), 'JetBrains Mono', 'Courier New', monospace;
  font-size: 12.5px;
  background: transparent;
  padding: 0 1px;
  color: #000;
  font-feature-settings: "liga" 0;
}

/* ─── Figure ─── */
.wp-figure {
  margin: 16px auto 20px;
  text-align: center;
  max-width: 100%;
}
.wp-loop-svg {
  width: 100%;
  max-width: 500px;
  height: auto;
}
.wp-figcaption {
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 12.5px;
  font-style: normal;
  color: #000;
  margin: 6px auto 0;
  text-align: center;
  max-width: 460px;
  line-height: 1.4;
}

/* ─── Tables ─── */
.wp-table {
  width: 100%;
  border-collapse: collapse;
  margin: 10px 0 16px;
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 13px;
  line-height: 1.35;
  text-align: left;
}
.wp-table thead th {
  text-align: left;
  font-weight: 700;
  padding: 5px 10px 5px 0;
  border-top: 1px solid #000;
  border-bottom: 1px solid #000;
  font-family: var(--font-wp-serif), 'EB Garamond', Times, serif;
  font-size: 12.5px;
  letter-spacing: 0;
  color: #000;
}
.wp-table tbody td {
  padding: 4px 10px 4px 0;
  vertical-align: top;
}
.wp-table tbody tr:last-child td {
  border-bottom: 1px solid #000;
}
.wp-note {
  color: #444;
  font-size: 12px;
  font-style: italic;
  margin-left: 4px;
}

/* ─── References ─── */
.wp-references {
  margin: 0 0 16px;
  padding-left: 28px;
  text-align: left;
  counter-reset: ref;
  list-style: none;
}
.wp-references li {
  font-size: 13px;
  color: #000;
  margin-bottom: 4px;
  position: relative;
  padding-left: 4px;
  counter-increment: ref;
}
.wp-references li::before {
  content: "[" counter(ref) "]";
  position: absolute;
  left: -24px;
  width: 24px;
  color: #000;
}

/* ─── Colophon (plain centered italic) ─── */
.wp-colophon {
  margin-top: 24px;
  padding-top: 0;
  border: 0;
  text-align: center;
  font-style: italic;
  font-size: 12.5px;
  color: #000;
}

/* ─── Print / PDF ─────────────────────────────────────────────────
 *
 * Strategy: content flows continuously across pages (no aggressive
 * break-before on every section) so each printed page fills up. To
 * prevent ugly mid-chunk breaks we use:
 *   - widows/orphans = 3 so paragraphs never strand a single line
 *   - break-after: avoid on headings + figcaptions so they never
 *     end a page with their content on the next
 *   - break-inside: avoid on figures, tables, code blocks, formulas,
 *     pullquotes, and individual list items so no atomic block splits
 *   - explicit page break only after the cover (so the cover is its
 *     own page 1) and before References (so refs start fresh)
 * ────────────────────────────────────────────────────────────────── */
@media print {
  @page {
    size: A4;
    margin: 22mm 20mm 28mm;
    @bottom-center {
      content: counter(page);
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 10pt;
      color: #555;
    }
  }
  @page:first {
    @bottom-center { content: ""; }
  }

  .wp-header { display: none; }
  .wp-root {
    background: #fff;
    color: #000;
    font-size: 10pt;
    line-height: 1.35;
    /* Inherit widow/orphan controls everywhere */
    orphans: 3;
    widows: 3;
  }
  .wp-paper {
    padding: 0;
    max-width: 100%;
  }

  /* Bitcoin whitepaper convention: title + author + abstract are a
     header block on page 1, with §1 starting immediately below.
     No isolated cover page. Everything flows continuously. */
  .wp-page {
    break-before: auto;
    page-break-before: auto;
  }
  .wp-cover {
    break-after: auto;
    page-break-after: auto;
    min-height: auto;
    padding: 0;
  }
  /* References flows naturally with §8 — no forced fresh page (was
     producing a near-empty last page when refs were short). */

  /* Each h3 subsection is wrapped in <div class="wp-subsection"> so
     the whole block (heading + paragraphs + formula/table/figure)
     stays on one page. Chrome falls back to splitting only if a
     subsection truly cannot fit on a single fresh page. */
  .wp-subsection {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* Lists keep all items together as one block. */
  .wp-list,
  .wp-references {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .wp-cover { padding-top: 0; min-height: auto; }
  .wp-cover .wp-title { font-size: 14pt; font-weight: 700; margin-bottom: 14pt; }
  .wp-cover .wp-author { font-size: 10.5pt; margin-bottom: 1pt; }
  .wp-cover .wp-author-meta { font-size: 10pt; margin-bottom: 1pt; }
  .wp-author-block { margin-bottom: 18pt; }
  /* Abstract inherits column width from .wp-paper — no nested constraint */
  .wp-cover-abstract { font-size: 9.5pt; line-height: 1.45; }

  .wp-section-heading {
    font-size: 12pt;
    font-weight: 700;
    margin-top: 12pt;
    margin-bottom: 4pt;
    break-after: avoid;
    page-break-after: avoid;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .wp-subheading {
    font-size: 10.5pt;
    font-weight: 700;
    margin-top: 8pt;
    margin-bottom: 3pt;
    break-after: avoid;
    page-break-after: avoid;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* Atomic blocks — never split across pages */
  .wp-figure,
  .wp-table,
  .wp-codeblock,
  .wp-formula,
  .wp-pullquote {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .wp-table { font-size: 10pt; }
  .wp-codeblock, .wp-formula {
    font-size: 9.5pt;
    border-color: #000 !important;
  }
  .wp-figcaption {
    break-before: avoid;
    page-break-before: avoid;
  }

  /* List items shouldn't be split mid-item; whole list can break between items. */
  .wp-list li {
    break-inside: avoid;
    page-break-inside: avoid;
  }

  /* Paragraphs use widow/orphan control (already set on root) — no break-inside
     because long paragraphs would force big white gaps; 3-line widow rule is enough. */
  .wp-paper p {
    orphans: 3;
    widows: 3;
  }
}

/* ─── Mobile ─── */
@media (max-width: 640px) {
  .wp-paper {
    padding: 32px 20px 64px;
    text-align: left;
  }
  .wp-cover { padding: 24px 0 24px; min-height: auto; }
  .wp-title { font-size: 32px; margin-top: 32px; }
  .wp-subtitle { font-size: 15.5px; margin-bottom: 36px; }
  .wp-cover-abstract { font-size: 13.5px; }
  .wp-section-heading { font-size: 19px; }
  .wp-subheading { font-size: 15px; }
  .wp-paper { font-size: 15px; }
  .wp-codeblock, .wp-formula { font-size: 11.5px; }
  .wp-table { font-size: 13px; }
  .wp-toc { padding: 0; }
  .wp-toc-list a { font-size: 13.5px; }
  .wp-pullquote { margin: 12px 8px 18px; font-size: 14.5px; }
}
`;
