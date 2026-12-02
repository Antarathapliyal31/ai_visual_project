// Each room's two missions (see src/core/missions.js for what they can be),
// written by a language model with `node scripts/generate-level.mjs --missions`
// and checked against what the room holds. A room missing here gets
// defaultMissions() in the game. This file is rewritten by the script.

export const MISSIONS = {
  "artist-studio": {
    "by": "Gemini (gemini-4-hydrogen) through Google's Gemini API",
    "missions": [
      {
        "type": "clear",
        "title": "Wreck the Worktable",
        "piece": "diningTable"
      },
      {
        "type": "hide",
        "title": "Monster Under Bed",
        "spot": "underBed"
      }
    ]
  },
  "cardboard-alley": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Buffet Disaster",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Cardboard Box Phantom",
        "spot": "underArmchair"
      }
    ]
  },
  "cat-lovers-flat": {
    "by": "Gemini (gemini-4-hydrogen) through Google's Gemini API",
    "missions": [
      {
        "type": "clear",
        "title": "High Shelf Havoc",
        "piece": "wallShelf"
      },
      {
        "type": "hide",
        "title": "Armchair Peekaboo",
        "spot": "underArmchair"
      }
    ]
  },
  "converted-warehouse": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "clear",
        "title": "Clear the Deck",
        "piece": "diningTable"
      },
      {
        "type": "hide",
        "title": "Shadow Under Bed",
        "spot": "underBed"
      }
    ]
  },
  "craft-room": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Crafty Destruction",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Cozy Craft Hole",
        "spot": "underArmchair"
      }
    ]
  },
  "family-lounge": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Dinner Is Ruined",
        "kind": "plate",
        "count": 2,
        "piece": "diningTable"
      },
      {
        "type": "hide",
        "title": "Undercover Feathers",
        "spot": "underArmchair"
      }
    ]
  },
  "first-night": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "knock",
        "title": "Desk Cleanup Crew",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Undercover Bed Bug",
        "spot": "underBed"
      }
    ]
  },
  "guest-room": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Buffet Smash",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Under Bed Phantom",
        "spot": "underBed"
      }
    ]
  },
  "holiday-rental": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Breakfast Table Smash",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Undercover Rental Guest",
        "spot": "underBed"
      }
    ]
  },
  "home-cinema": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Screen Time Snack",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Cinematic Suspense",
        "spot": "underArmchair"
      }
    ]
  },
  "home-office": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Dish Destruction",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Armchair Shadow Cat",
        "spot": "underArmchair"
      }
    ]
  },
  "kitchen-diner": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Plate Smash",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "sneak",
        "title": "Whisker Close Call"
      }
    ]
  },
  "minimalist-studio": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Stark White Shards",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Unseen Under Bed",
        "spot": "underBed"
      }
    ]
  },
  "musicians-flat": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Symphony of Smashes",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Undercover Soundcheck",
        "spot": "underBed"
      }
    ]
  },
  "open-house": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Unstage the Desk",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Underbed Inspector",
        "spot": "underBed"
      }
    ]
  },
  "original": {
    "by": "Gemini (gemini-4-hydrogen) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Late Night Dishes",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Monster Under Bed",
        "spot": "underBed"
      }
    ]
  },
  "plush-parlour": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Dish Destruction",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Under Chair Cover",
        "spot": "underArmchair"
      }
    ]
  },
  "reading-den": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "knock",
        "title": "Literary Avalanche",
        "kind": "book",
        "count": 6,
        "piece": "bookshelf"
      },
      {
        "type": "hide",
        "title": "Armchair Phantom",
        "spot": "underArmchair"
      }
    ]
  },
  "sparse-bedroom": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Late Night Smash",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Undercover Bed Bug",
        "spot": "underBed"
      }
    ]
  },
  "student-cram-pad": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Midnight Snack Cleaned",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Study Break Shadow",
        "spot": "underArmchair"
      }
    ]
  },
  "student-flat-mess": {
    "by": "Gemini (gemini-4-hydrogen) through Google's Gemini API",
    "missions": [
      {
        "type": "clear",
        "title": "Clear the Leftovers",
        "piece": "diningTable"
      },
      {
        "type": "hide",
        "title": "No Monsters Here",
        "spot": "underBed"
      }
    ]
  },
  "tea-and-doilies": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Porcelain Demolition",
        "kind": "plate",
        "count": 4
      },
      {
        "type": "hide",
        "title": "Tablecloth Phantom",
        "spot": "underTable"
      }
    ]
  },
  "teenagers-bedroom": {
    "by": "Gemini (gemini-3.6-flash) through Google's Gemini API",
    "missions": [
      {
        "type": "break",
        "title": "Desk Snack Attack",
        "kind": "plate",
        "count": 3,
        "piece": "desk"
      },
      {
        "type": "hide",
        "title": "Undercover Dust Bunny",
        "spot": "underBed"
      }
    ]
  }
};
