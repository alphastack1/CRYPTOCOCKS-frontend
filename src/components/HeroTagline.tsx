"use client";

import { useEffect, useState } from "react";

const TAGLINES = [
  // Classic fighting game vibes
  "WINNER TAKES ALL",
  "ENTER THE RING",
  "READY TO RUMBLE",
  "LET THEM FIGHT",
  "SHOW NO WEAKNESS",
  "BATTLE FOR GLORY",
  "NO MERCY ON CHAIN",
  "PROVE YOUR WORTH",
  "FIGHT OR FOLD",
  "THE ARENA AWAITS",
  "ROUND ONE. FIGHT.",
  "FINISH THE FIGHT",
  "CHOOSE YOUR FIGHTER",
  "TEST YOUR MIGHT",
  "BRING THE HEAT",
  "FIGHT NIGHT",
  "MAKE YOUR MOVE",
  "FLAWLESS VICTORY",
  "HERE COMES A NEW CHALLENGER",
  "K.O.",

  // Betting / stakes
  "PLACE YOUR BETS",
  "STAKE YOUR CLAIM",
  "ALL IN OR NOTHING",
  "MNT ON THE LINE",
  "DOUBLE OR NOTHING",
  "HIGH STAKES COMBAT",
  "RAISE THE STAKES",
  "GO BIG OR GO HOME",
  "FORTUNE FAVORS THE BOLD",
  "BET IT ALL",
  "WINNER WINNER",
  "CASH OR CRASH",
  "ALL BETS ARE FINAL",
  "PUT YOUR MNT WHERE YOUR MOUTH IS",
  "THE HOUSE ALWAYS LOSES",
  "RISK IT FOR THE BISCUIT",

  // Hype / energy
  "NO GUTS NO GLORY",
  "BORN TO FIGHT",
  "CHAOS IS A LADDER",
  "SEND IT",
  "FULL SEND",
  "BUILT DIFFERENT",
  "TALK IS CHEAP",
  "LEGENDS ARE MADE",
  "ONLY THE STRONG SURVIVE",
  "NO RETREAT NO SURRENDER",
  "ZERO TO HERO",
  "BRING YOUR A GAME",
  "THE GLOVES ARE OFF",
  "EAT SLEEP FIGHT REPEAT",
  "FEAR NOTHING",

  // Crypto / on-chain flavor
  "ON CHAIN. ON SIGHT.",
  "MINT. FIGHT. WIN.",
  "WAGMI OR NGMI",
  "NOT YOUR KEYS NOT YOUR FIGHT",
  "LOCK MNT. THROW HANDS.",
  "DECENTRALIZED DESTRUCTION",
  "TRUSTLESS COMBAT",
  "GAS FEES ARE WORTH IT",
  "BLOCK BY BLOCK",
  "IMMUTABLE VIOLENCE",
  "COMMIT REVEAL DESTROY",
  "PERMISSIONLESS WARFARE",
  "WEN FIGHT",

  // Trash talk / attitude
  "YOUR COCK VS MINE",
  "SCARED MONEY DON'T MAKE MONEY",
  "COME AT ME BRO",
  "YOU FEELING LUCKY",
  "THINK YOU'RE TOUGH",
  "PECKING ORDER",
  "SURVIVAL OF THE FITTEST",
  "MAY THE BEST COCK WIN",
  "TOP OF THE FOOD CHAIN",
  "CLUCK AROUND AND FIND OUT",
  "DON'T BE CHICKEN",
  "COCK OF THE WALK",

  // Care / training / Spartan
  "TRAIN. FIGHT. BET. SURVIVE.",
  "HATCH. RAISE. UNLEASH.",
  "FEED THE BEAST",
  "TRAIN HARD DIE HARDER",
  "CLUB OR CASKET",
  "CARE IS COMBAT",
  "EVERY CLUCK COUNTS",
  "BUILT IN THE CLUB",
  "SHARPEN THE SPURS",
  "DAILY GRIND DAILY GRIT",
  "FORGED IN FEED",
  "MIND. BODY. MOLT.",
  "DISCIPLINE WINS POTS",

  // Perma-death / stakes
  "BURN OR BURY",
  "PERMA-DEATH ON CHAIN",
  "LOSERS DON'T COME BACK",
  "BURNED ON CHAIN",
  "REDUCED TO ASHES",
  "ONE LIFE. ZERO RETRIES.",
  "DEATH IS FINAL HERE",
  "PERMANENTLY INCINERATED",
  "THE CLUB REMEMBERS NOTHING",
];

/** Rotating hero tagline - fades between slogans every few seconds. */
export function HeroTagline({ className = "" }: { className?: string }) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * TAGLINES.length));
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      // Fade out
      setVisible(false);
      // After fade-out, swap text + fade in
      setTimeout(() => {
        setIndex((prev) => {
          let next: number;
          do {
            next = Math.floor(Math.random() * TAGLINES.length);
          } while (next === prev && TAGLINES.length > 1);
          return next;
        });
        setVisible(true);
      }, 400); // match CSS transition duration
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className={`inline-block transition-opacity duration-400 ${visible ? "opacity-100" : "opacity-0"} ${className}`}
    >
      {TAGLINES[index]}
    </span>
  );
}
