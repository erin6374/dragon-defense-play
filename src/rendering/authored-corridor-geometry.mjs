// DD-10 reusable architectural geometry, P13-D06-ARCH-EXP.
// AG profile and parcel adaptation; no automatic mounting, no runtime hooks.
// Facades require true removal of the original ground-level wall span, not overlaying opaque shells.
// Public realm and all projecting details require live clearance and owner checks before mounting.
// Parts are actual local oriented-box mesh primitives. No photo verification or tenant currency claimed.
export const METADATA = {
  "schema": 1,
  "source": "73de5046265a4992b567024ad7e9d44327969193",
  "sourceModuleBlob": "1b089b2f5cf23149f3b614eb3b0007314a239b2f",
  "sourceDatasetBlob": "5495e02dae51859b969aa2e1c4ec2a86bc7d7d40",
  "baseRuntime": "fb2760d6da8827e1d3a0f4e6fa47e09fbd824796",
  "candidatePackBlob": "d957a457c028530ad2b9bb6d972d22d23c2030dc",
  "coordinateSpace": "viewer-local metres; use existing architecture root once; no collision or damage authority",
  "offset": [
    255.88,
    -0.34,
    22.06
  ],
  "grade": -0.58,
  "facades": 23,
  "publicRealm": 17,
  "facadeParts": 1302,
  "realmParts": 401,
  "boxTriangles": 20436,
  "skippedProfiles": [
    "li-1502951",
    "li-1073049",
    "li-1007658",
    "li-1550412"
  ],
  "validation": "Executed pure JS source-ring equality, unique ID, one entry, finite box mesh, facade bounds and sampled lot containment checks; no runtime/browser/GPU or independent clearance verification. All 401 public realm part bases checked against the rebased candidate ground surface, 0.015 m above nominal game grade.",
  "publicRealmLocalGroundTop": -0.225,
  "publicRealmWorldGroundTop": -0.565
};
export const FACADES = [
 {
  "id": "li-1074077",
  "bin": "1074077",
  "sourceName": "LT International Beauty School",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -794.64,
    9.75
   ],
   [
    -793.57,
    64.41
   ],
   [
    -802.69,
    64.37
   ],
   [
    -802.64,
    22.14
   ],
   [
    -810.37,
    22.19
   ],
   [
    -810.49,
    10.86
   ],
   [
    -802.56,
    10.93
   ],
   [
    -802.55,
    9.77
   ]
  ],
  "sourceHeight": 9.74,
  "edgeIndex": 5,
  "origin": [
   -810.49,
   10.86
  ],
  "tangent": [
   1,
   0.0088
  ],
  "outward": [
   0.0088,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    7.9303
   ],
   "y": [
    0,
    3.2467
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2577,
     1.6233,
     -0.09
    ],
    "size": [
     0.5155,
     3.2467,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "masonry-pier",
    "center": [
     7.6726,
     1.6233,
     -0.09
    ],
    "size": [
     0.5155,
     3.2467,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "header",
    "center": [
     3.9652,
     2.8571,
     -0.09
    ],
    "size": [
     6.8994,
     0.7792,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "bulkhead",
    "center": [
     1.8903,
     0.24,
     -0.09
    ],
    "size": [
     2.7497,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.8903,
     0.48,
     -0.065
    ],
    "size": [
     2.7497,
     0.07,
     0.24
    ],
    "color": 14209212
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.8903,
     1.4737,
     -0.55
    ],
    "size": [
     2.7497,
     1.9875,
     0.06
    ],
    "color": 15786180,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.8903,
     0.76,
     -0.38
    ],
    "size": [
     2.1448,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.8903,
     1.4737,
     -0.16
    ],
    "size": [
     2.7497,
     1.9875,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.5155,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8903,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.2652,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.8903,
     2.1875,
     -0.115
    ],
    "size": [
     2.7497,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     6.04,
     0.24,
     -0.09
    ],
    "size": [
     2.7497,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     6.04,
     0.48,
     -0.065
    ],
    "size": [
     2.7497,
     0.07,
     0.24
    ],
    "color": 14209212
   },
   {
    "role": "generic-interior-backing",
    "center": [
     6.04,
     1.4737,
     -0.55
    ],
    "size": [
     2.7497,
     1.9875,
     0.06
    ],
    "color": 15786180,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     6.04,
     0.76,
     -0.38
    ],
    "size": [
     2.1448,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     6.04,
     1.4737,
     -0.16
    ],
    "size": [
     2.7497,
     1.9875,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     4.6652,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     6.04,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.4148,
     1.4737,
     -0.115
    ],
    "size": [
     0.055,
     1.9875,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     6.04,
     2.1875,
     -0.115
    ],
    "size": [
     2.7497,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.3002,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "door-jamb",
    "center": [
     3.3002,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.6302,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "door-jamb",
    "center": [
     4.6302,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     3.9652,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "recessed-door",
    "center": [
     3.9652,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     3.9652,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     3.9652,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     3.9652,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15786180,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     3.9652,
     2.3837,
     -0.12
    ],
    "size": [
     1.4,
     0.1675,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     3.9652,
     2.8181,
     0.035
    ],
    "size": [
     6.8994,
     0.28,
     0.1
    ],
    "color": 2831936,
    "label": "LT International Beauty School",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     3.9652,
     2.6311,
     0.05
    ],
    "size": [
     6.8994,
     0.055,
     0.07
    ],
    "color": 13149018,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     3.9652,
     3.1567,
     0.04
    ],
    "size": [
     7.4148,
     0.12,
     0.16
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     3.9652,
     2.3775,
     0.29
    ],
    "size": [
     6.8994,
     0.13,
     0.68
    ],
    "color": 2436662,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     3.9652,
     2.2775,
     0.57
    ],
    "size": [
     6.8994,
     0.18,
     0.1
    ],
    "color": 2436662,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.3779,
     4.87,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.3779,
     4.87,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.3779,
     4.32,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.1027,
     4.87,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.1027,
     4.87,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.1027,
     4.32,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.8276,
     4.87,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.8276,
     4.87,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.8276,
     4.32,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.5524,
     4.87,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.5524,
     4.87,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.5524,
     4.32,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.3779,
     8.1167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.3779,
     8.1167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.3779,
     7.5667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.1027,
     8.1167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.1027,
     8.1167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.1027,
     7.5667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.8276,
     8.1167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.8276,
     8.1167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.8276,
     7.5667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.5524,
     8.1167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.5524,
     8.1167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.5524,
     7.5667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1546951",
  "bin": "1546951",
  "sourceName": "2500 N Broad Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -724.88,
    10
   ],
   [
    -717.38,
    10.02
   ],
   [
    -717.23,
    10.02
   ],
   [
    -717.3,
    20.33
   ],
   [
    -714.93,
    20.33
   ],
   [
    -709.09,
    26.36
   ],
   [
    -709.09,
    27.47
   ],
   [
    -708.36,
    27.46
   ],
   [
    -708.34,
    32.88
   ],
   [
    -709.27,
    32.89
   ],
   [
    -709.35,
    46.72
   ],
   [
    -717.23,
    46.64
   ],
   [
    -717.23,
    64.54
   ],
   [
    -724.63,
    64.56
   ]
  ],
  "sourceHeight": 7.72,
  "edgeIndex": 0,
  "origin": [
   -724.88,
   10
  ],
  "tangent": [
   1,
   0.0027
  ],
  "outward": [
   0.0027,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    7.5
   ],
   "y": [
    0,
    3.86
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2438,
     1.93,
     -0.09
    ],
    "size": [
     0.4875,
     3.86,
     0.18
    ],
    "color": 9720386
   },
   {
    "role": "masonry-pier",
    "center": [
     7.2563,
     1.93,
     -0.09
    ],
    "size": [
     0.4875,
     3.86,
     0.18
    ],
    "color": 9720386
   },
   {
    "role": "header",
    "center": [
     3.75,
     3.3968,
     -0.09
    ],
    "size": [
     6.525,
     0.9264,
     0.18
    ],
    "color": 9720386
   },
   {
    "role": "bulkhead",
    "center": [
     1.7688,
     0.24,
     -0.09
    ],
    "size": [
     2.5625,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.7688,
     0.48,
     -0.065
    ],
    "size": [
     2.5625,
     0.07,
     0.24
    ],
    "color": 14340284
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.7688,
     1.7068,
     -0.55
    ],
    "size": [
     2.5625,
     2.4536,
     0.06
    ],
    "color": 15653301,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.7688,
     0.76,
     -0.38
    ],
    "size": [
     1.9988,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.7688,
     1.7068,
     -0.16
    ],
    "size": [
     2.5625,
     2.4536,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.4875,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.7688,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.05,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.7688,
     2.6536,
     -0.115
    ],
    "size": [
     2.5625,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     5.7313,
     0.24,
     -0.09
    ],
    "size": [
     2.5625,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     5.7313,
     0.48,
     -0.065
    ],
    "size": [
     2.5625,
     0.07,
     0.24
    ],
    "color": 14340284
   },
   {
    "role": "generic-interior-backing",
    "center": [
     5.7313,
     1.7068,
     -0.55
    ],
    "size": [
     2.5625,
     2.4536,
     0.06
    ],
    "color": 15653301,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     5.7313,
     0.76,
     -0.38
    ],
    "size": [
     1.9988,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     5.7313,
     1.7068,
     -0.16
    ],
    "size": [
     2.5625,
     2.4536,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     4.45,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.7313,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.0125,
     1.7068,
     -0.115
    ],
    "size": [
     0.055,
     2.4536,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     5.7313,
     2.6536,
     -0.115
    ],
    "size": [
     2.5625,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.085,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "door-jamb",
    "center": [
     3.085,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.415,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "door-jamb",
    "center": [
     4.415,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     3.75,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "recessed-door",
    "center": [
     3.75,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     3.75,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     3.75,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     3.75,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15653301,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     3.75,
     2.6168,
     -0.12
    ],
    "size": [
     1.4,
     0.6336,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     3.75,
     3.3505,
     0.035
    ],
    "size": [
     6.525,
     0.28,
     0.1
    ],
    "color": 3095364,
    "label": "2500 N Broad Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     3.75,
     3.1281,
     0.05
    ],
    "size": [
     6.525,
     0.055,
     0.07
    ],
    "color": 13212490,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     3.75,
     3.77,
     0.04
    ],
    "size": [
     7.0125,
     0.12,
     0.16
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     3.75,
     2.8436,
     0.29
    ],
    "size": [
     6.525,
     0.13,
     0.68
    ],
    "color": 2502969,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     3.75,
     2.7436,
     0.57
    ],
    "size": [
     6.525,
     0.18,
     0.1
    ],
    "color": 2502969,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.575,
     5.79,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.575,
     5.79,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.575,
     5.24,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.75,
     5.79,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.75,
     5.79,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.75,
     5.24,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.925,
     5.79,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.925,
     5.79,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.925,
     5.24,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1050692",
  "bin": "1050692",
  "sourceName": "Tribe Cafe",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -397.69,
    35.32
   ],
   [
    -397.41,
    9.92
   ],
   [
    -386.78,
    10.04
   ],
   [
    -386.86,
    35.49
   ]
  ],
  "sourceHeight": 10.81,
  "edgeIndex": 1,
  "origin": [
   -397.41,
   9.92
  ],
  "tangent": [
   0.9999,
   0.0113
  ],
  "outward": [
   0.0113,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    10.6307
   ],
   "y": [
    0,
    3.6033
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.3455,
     1.8017,
     -0.09
    ],
    "size": [
     0.691,
     3.6033,
     0.18
    ],
    "color": 10181188
   },
   {
    "role": "masonry-pier",
    "center": [
     10.2852,
     1.8017,
     -0.09
    ],
    "size": [
     0.691,
     3.6033,
     0.18
    ],
    "color": 10181188
   },
   {
    "role": "header",
    "center": [
     5.3153,
     3.1709,
     -0.09
    ],
    "size": [
     9.2487,
     0.8648,
     0.18
    ],
    "color": 10181188
   },
   {
    "role": "bulkhead",
    "center": [
     2.6532,
     0.24,
     -0.09
    ],
    "size": [
     3.9243,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.6532,
     0.48,
     -0.065
    ],
    "size": [
     3.9243,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.6532,
     1.6093,
     -0.55
    ],
    "size": [
     3.9243,
     2.2585,
     0.06
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.6532,
     0.76,
     -0.38
    ],
    "size": [
     3.061,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.6532,
     1.6093,
     -0.16
    ],
    "size": [
     3.9243,
     2.2585,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.691,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.9991,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.3072,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.6153,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.6532,
     2.4585,
     -0.115
    ],
    "size": [
     3.9243,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     7.9775,
     0.24,
     -0.09
    ],
    "size": [
     3.9243,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     7.9775,
     0.48,
     -0.065
    ],
    "size": [
     3.9243,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     7.9775,
     1.6093,
     -0.55
    ],
    "size": [
     3.9243,
     2.2585,
     0.06
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     7.9775,
     0.76,
     -0.38
    ],
    "size": [
     3.061,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     7.9775,
     1.6093,
     -0.16
    ],
    "size": [
     3.9243,
     2.2585,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     6.0153,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.3235,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.6316,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     9.9397,
     1.6093,
     -0.115
    ],
    "size": [
     0.055,
     2.2585,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     7.9775,
     2.4585,
     -0.115
    ],
    "size": [
     3.9243,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.6503,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     4.6503,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     5.9803,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     5.9803,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     5.3153,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "recessed-door",
    "center": [
     5.3153,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     5.3153,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     5.3153,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     5.3153,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     5.3153,
     2.5193,
     -0.12
    ],
    "size": [
     1.4,
     0.4385,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     5.3153,
     3.1277,
     0.035
    ],
    "size": [
     9.2487,
     0.28,
     0.1
    ],
    "color": 9321262,
    "label": "Tribe Cafe",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     5.3153,
     2.9201,
     0.05
    ],
    "size": [
     9.2487,
     0.055,
     0.07
    ],
    "color": 13935193,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     5.3153,
     3.5133,
     0.04
    ],
    "size": [
     9.9397,
     0.12,
     0.16
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     5.3153,
     2.6485,
     0.29
    ],
    "size": [
     9.2487,
     0.13,
     0.68
    ],
    "color": 7548194,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     5.3153,
     2.5485,
     0.57
    ],
    "size": [
     9.2487,
     0.18,
     0.1
    ],
    "color": 7548194,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6159,
     5.405,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6159,
     5.405,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6159,
     4.855,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.4656,
     5.405,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.4656,
     5.405,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.4656,
     4.855,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.3153,
     5.405,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.3153,
     5.405,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.3153,
     4.855,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.1651,
     5.405,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.1651,
     5.405,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.1651,
     4.855,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.0148,
     5.405,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.0148,
     5.405,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.0148,
     4.855,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6159,
     9.0083,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6159,
     9.0083,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6159,
     8.4583,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.4656,
     9.0083,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.4656,
     9.0083,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.4656,
     8.4583,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.3153,
     9.0083,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.3153,
     9.0083,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.3153,
     8.4583,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.1651,
     9.0083,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.1651,
     9.0083,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.1651,
     8.4583,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.0148,
     9.0083,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.0148,
     9.0083,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.0148,
     8.4583,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1071545",
  "bin": "1071545",
  "sourceName": "Sunoco",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -1010.5,
    39.6
   ],
   [
    -1010.5,
    29.2
   ],
   [
    -1006.9,
    29.3
   ],
   [
    -1006.7,
    10.9
   ],
   [
    -1006.3,
    10.5
   ],
   [
    -997.6,
    10.5
   ],
   [
    -997.1,
    11
   ],
   [
    -997.2,
    29.1
   ],
   [
    -988.1,
    29.2
   ],
   [
    -988.2,
    39.8
   ]
  ],
  "sourceHeight": 5.89,
  "edgeIndex": 4,
  "origin": [
   -1006.3,
   10.5
  ],
  "tangent": [
   1,
   0
  ],
  "outward": [
   0,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    8.7
   ],
   "y": [
    0,
    4.6
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2827,
     2.3,
     -0.09
    ],
    "size": [
     0.5655,
     4.6,
     0.18
    ],
    "color": 12170408
   },
   {
    "role": "masonry-pier",
    "center": [
     8.4172,
     2.3,
     -0.09
    ],
    "size": [
     0.5655,
     4.6,
     0.18
    ],
    "color": 12170408
   },
   {
    "role": "header",
    "center": [
     4.35,
     4.048,
     -0.09
    ],
    "size": [
     7.569,
     1.104,
     0.18
    ],
    "color": 12170408
   },
   {
    "role": "bulkhead",
    "center": [
     2.1077,
     0.24,
     -0.09
    ],
    "size": [
     3.0845,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.1077,
     0.48,
     -0.065
    ],
    "size": [
     3.0845,
     0.07,
     0.24
    ],
    "color": 14868180
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.1077,
     1.988,
     -0.55
    ],
    "size": [
     3.0845,
     3.016,
     0.06
    ],
    "color": 15659766,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.1077,
     0.76,
     -0.38
    ],
    "size": [
     2.4059,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.1077,
     1.988,
     -0.16
    ],
    "size": [
     3.0845,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.5655,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.5937,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.6218,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.65,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.1077,
     3.216,
     -0.115
    ],
    "size": [
     3.0845,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     6.5922,
     0.24,
     -0.09
    ],
    "size": [
     3.0845,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     6.5922,
     0.48,
     -0.065
    ],
    "size": [
     3.0845,
     0.07,
     0.24
    ],
    "color": 14868180
   },
   {
    "role": "generic-interior-backing",
    "center": [
     6.5922,
     1.988,
     -0.55
    ],
    "size": [
     3.0845,
     3.016,
     0.06
    ],
    "color": 15659766,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     6.5922,
     0.76,
     -0.38
    ],
    "size": [
     2.4059,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     6.5922,
     1.988,
     -0.16
    ],
    "size": [
     3.0845,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     5.05,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     6.0782,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.1063,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.1345,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     6.5922,
     3.216,
     -0.115
    ],
    "size": [
     3.0845,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.685,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14868180
   },
   {
    "role": "door-jamb",
    "center": [
     3.685,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     5.015,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14868180
   },
   {
    "role": "door-jamb",
    "center": [
     5.015,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     4.35,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14868180
   },
   {
    "role": "recessed-door",
    "center": [
     4.35,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     4.35,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     4.35,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     4.35,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15659766,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     4.35,
     2.898,
     -0.12
    ],
    "size": [
     1.4,
     1.196,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     4.35,
     3.9928,
     0.035
    ],
    "size": [
     7.569,
     0.28,
     0.1
    ],
    "color": 1783912,
    "label": "Sunoco",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     4.35,
     3.7278,
     0.05
    ],
    "size": [
     7.569,
     0.055,
     0.07
    ],
    "color": 15244068,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     4.35,
     4.51,
     0.04
    ],
    "size": [
     8.1345,
     0.12,
     0.16
    ],
    "color": 14868180,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     4.35,
     3.406,
     0.29
    ],
    "size": [
     7.569,
     0.13,
     0.68
    ],
    "color": 1717600,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     4.35,
     3.306,
     0.57
    ],
    "size": [
     7.569,
     0.18,
     0.1
    ],
    "color": 1717600,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1052295",
  "bin": "1052295",
  "sourceName": "Dunkin'",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -489.25,
    11.94
   ],
   [
    -489.1,
    11.94
   ],
   [
    -488.82,
    30.75
   ],
   [
    -493.37,
    30.82
   ],
   [
    -493.34,
    32.73
   ],
   [
    -497.47,
    32.79
   ],
   [
    -497.5,
    30.75
   ],
   [
    -498.6,
    30.77
   ],
   [
    -498.89,
    12.09
   ]
  ],
  "sourceHeight": 6.64,
  "edgeIndex": 8,
  "origin": [
   -498.89,
   12.09
  ],
  "tangent": [
   0.9999,
   -0.0156
  ],
  "outward": [
   -0.0156,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    9.6412
   ],
   "y": [
    0,
    3.32
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.3133,
     1.66,
     -0.09
    ],
    "size": [
     0.6267,
     3.32,
     0.18
    ],
    "color": 9261632
   },
   {
    "role": "masonry-pier",
    "center": [
     9.3278,
     1.66,
     -0.09
    ],
    "size": [
     0.6267,
     3.32,
     0.18
    ],
    "color": 9261632
   },
   {
    "role": "header",
    "center": [
     4.8206,
     2.9216,
     -0.09
    ],
    "size": [
     8.3878,
     0.7968,
     0.18
    ],
    "color": 9261632
   },
   {
    "role": "bulkhead",
    "center": [
     2.3736,
     0.24,
     -0.09
    ],
    "size": [
     3.4939,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.3736,
     0.48,
     -0.065
    ],
    "size": [
     3.4939,
     0.07,
     0.24
    ],
    "color": 14472127
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.3736,
     1.5016,
     -0.55
    ],
    "size": [
     3.4939,
     2.0432,
     0.06
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.3736,
     0.76,
     -0.38
    ],
    "size": [
     2.7252,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.3736,
     1.5016,
     -0.16
    ],
    "size": [
     3.4939,
     2.0432,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.6267,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.7913,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.9559,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.1206,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.3736,
     2.2432,
     -0.115
    ],
    "size": [
     3.4939,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     7.2675,
     0.24,
     -0.09
    ],
    "size": [
     3.4939,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     7.2675,
     0.48,
     -0.065
    ],
    "size": [
     3.4939,
     0.07,
     0.24
    ],
    "color": 14472127
   },
   {
    "role": "generic-interior-backing",
    "center": [
     7.2675,
     1.5016,
     -0.55
    ],
    "size": [
     3.4939,
     2.0432,
     0.06
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     7.2675,
     0.76,
     -0.38
    ],
    "size": [
     2.7252,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     7.2675,
     1.5016,
     -0.16
    ],
    "size": [
     3.4939,
     2.0432,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     5.5206,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     6.6852,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.8499,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     9.0145,
     1.5016,
     -0.115
    ],
    "size": [
     0.055,
     2.0432,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     7.2675,
     2.2432,
     -0.115
    ],
    "size": [
     3.4939,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.1556,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14472127
   },
   {
    "role": "door-jamb",
    "center": [
     4.1556,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     5.4856,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14472127
   },
   {
    "role": "door-jamb",
    "center": [
     5.4856,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     4.8206,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14472127
   },
   {
    "role": "recessed-door",
    "center": [
     4.8206,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     4.8206,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     4.8206,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     4.8206,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     4.8206,
     2.4116,
     -0.12
    ],
    "size": [
     1.4,
     0.2232,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     4.8206,
     2.8818,
     0.035
    ],
    "size": [
     8.3878,
     0.28,
     0.1
    ],
    "color": 14246440,
    "label": "Dunkin'",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     4.8206,
     2.6905,
     0.05
    ],
    "size": [
     8.3878,
     0.055,
     0.07
    ],
    "color": 11021930,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     4.8206,
     3.23,
     0.04
    ],
    "size": [
     9.0145,
     0.12,
     0.16
    ],
    "color": 14472127,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     4.8206,
     2.4332,
     0.29
    ],
    "size": [
     8.3878,
     0.13,
     0.68
    ],
    "color": 12734240,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     4.8206,
     2.3332,
     0.57
    ],
    "size": [
     8.3878,
     0.18,
     0.1
    ],
    "color": 12734240,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6752,
     4.98,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6752,
     4.98,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6752,
     4.43,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472127,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.7721,
     4.98,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.7721,
     4.98,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.7721,
     4.43,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472127,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.8691,
     4.98,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.8691,
     4.98,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.8691,
     4.43,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472127,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.966,
     4.98,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.966,
     4.98,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.966,
     4.43,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472127,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1050689",
  "bin": "1050689",
  "sourceName": "Tribe Cafe North Annex",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -403.09,
    33.44
   ],
   [
    -402.87,
    9.86
   ],
   [
    -402.54,
    9.87
   ],
   [
    -397.41,
    9.92
   ],
   [
    -397.69,
    35.32
   ],
   [
    -403.1,
    35.24
   ]
  ],
  "sourceHeight": 14.68,
  "edgeIndex": 2,
  "origin": [
   -402.54,
   9.87
  ],
  "tangent": [
   1,
   0.0097
  ],
  "outward": [
   0.0097,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.1302
   ],
   "y": [
    0,
    3.67
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1667,
     1.835,
     -0.09
    ],
    "size": [
     0.3335,
     3.67,
     0.18
    ],
    "color": 8670269
   },
   {
    "role": "masonry-pier",
    "center": [
     4.9635,
     1.835,
     -0.09
    ],
    "size": [
     0.3335,
     3.67,
     0.18
    ],
    "color": 8670269
   },
   {
    "role": "header",
    "center": [
     2.5651,
     3.2296,
     -0.09
    ],
    "size": [
     4.4633,
     0.8808,
     0.18
    ],
    "color": 8670269
   },
   {
    "role": "bulkhead",
    "center": [
     1.103,
     0.24,
     -0.09
    ],
    "size": [
     1.5391,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.103,
     0.48,
     -0.065
    ],
    "size": [
     1.5391,
     0.07,
     0.24
    ],
    "color": 14011319
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.103,
     1.6346,
     -0.55
    ],
    "size": [
     1.5391,
     2.3092,
     0.06
    ],
    "color": 15385224,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.103,
     0.76,
     -0.38
    ],
    "size": [
     1.2005,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.103,
     1.6346,
     -0.16
    ],
    "size": [
     1.5391,
     2.3092,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3335,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.103,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8725,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.103,
     2.5092,
     -0.115
    ],
    "size": [
     1.5391,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.0272,
     0.24,
     -0.09
    ],
    "size": [
     1.5391,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.0272,
     0.48,
     -0.065
    ],
    "size": [
     1.5391,
     0.07,
     0.24
    ],
    "color": 14011319
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.0272,
     1.6346,
     -0.55
    ],
    "size": [
     1.5391,
     2.3092,
     0.06
    ],
    "color": 15385224,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.0272,
     0.76,
     -0.38
    ],
    "size": [
     1.2005,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.0272,
     1.6346,
     -0.16
    ],
    "size": [
     1.5391,
     2.3092,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.2577,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.0272,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.7968,
     1.6346,
     -0.115
    ],
    "size": [
     0.055,
     2.3092,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.0272,
     2.5092,
     -0.115
    ],
    "size": [
     1.5391,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.9075,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "door-jamb",
    "center": [
     1.9075,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.2227,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "door-jamb",
    "center": [
     3.2227,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.5651,
     0.035,
     -0.22
    ],
    "size": [
     1.3852,
     0.07,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "recessed-door",
    "center": [
     2.5651,
     1.15,
     -0.43
    ],
    "size": [
     1.2552,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.5651,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.5651,
     2.18,
     -0.395
    ],
    "size": [
     1.3852,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.5651,
     1.15,
     -0.66
    ],
    "size": [
     1.3852,
     2.3,
     0.05
    ],
    "color": 15385224,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.5651,
     2.5446,
     -0.12
    ],
    "size": [
     1.3852,
     0.4892,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.5651,
     3.1856,
     0.035
    ],
    "size": [
     4.4633,
     0.28,
     0.1
    ],
    "color": 9321262,
    "label": "Tribe Cafe North Annex",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.5651,
     2.9742,
     0.05
    ],
    "size": [
     4.4633,
     0.055,
     0.07
    ],
    "color": 13219228,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.5651,
     3.58,
     0.04
    ],
    "size": [
     4.7968,
     0.12,
     0.16
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.5651,
     2.6992,
     0.29
    ],
    "size": [
     4.4633,
     0.13,
     0.68
    ],
    "color": 7548194,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.5651,
     2.5992,
     0.57
    ],
    "size": [
     4.4633,
     0.18,
     0.1
    ],
    "color": 7548194,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4493,
     5.505,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4493,
     5.505,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4493,
     4.955,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6809,
     5.505,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6809,
     5.505,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6809,
     4.955,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4493,
     9.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4493,
     9.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4493,
     8.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6809,
     9.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6809,
     9.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6809,
     8.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4493,
     12.845,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4493,
     12.845,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4493,
     12.295,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6809,
     12.845,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6809,
     12.845,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6809,
     12.295,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1531016",
  "bin": "1531016",
  "sourceName": "Ultimate Grooming II",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -338,
    31.99
   ],
   [
    -338.08,
    20.31
   ],
   [
    -339.04,
    20.33
   ],
   [
    -339.13,
    9.55
   ],
   [
    -332.82,
    9.59
   ],
   [
    -333.05,
    31.57
   ],
   [
    -334.47,
    33.52
   ],
   [
    -336.14,
    33.59
   ]
  ],
  "sourceHeight": 14.92,
  "edgeIndex": 3,
  "origin": [
   -339.13,
   9.55
  ],
  "tangent": [
   1,
   0.0063
  ],
  "outward": [
   0.0063,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    6.3101
   ],
   "y": [
    0,
    3.73
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2051,
     1.865,
     -0.09
    ],
    "size": [
     0.4102,
     3.73,
     0.18
    ],
    "color": 9195070
   },
   {
    "role": "masonry-pier",
    "center": [
     6.105,
     1.865,
     -0.09
    ],
    "size": [
     0.4102,
     3.73,
     0.18
    ],
    "color": 9195070
   },
   {
    "role": "header",
    "center": [
     3.1551,
     3.2824,
     -0.09
    ],
    "size": [
     5.4898,
     0.8952,
     0.18
    ],
    "color": 9195070
   },
   {
    "role": "bulkhead",
    "center": [
     1.4326,
     0.24,
     -0.09
    ],
    "size": [
     2.0449,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.4326,
     0.48,
     -0.065
    ],
    "size": [
     2.0449,
     0.07,
     0.24
    ],
    "color": 14471868
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.4326,
     1.6574,
     -0.55
    ],
    "size": [
     2.0449,
     2.3548,
     0.06
    ],
    "color": 15388576,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.4326,
     0.76,
     -0.38
    ],
    "size": [
     1.595,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.4326,
     1.6574,
     -0.16
    ],
    "size": [
     2.0449,
     2.3548,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.4102,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.4326,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.4551,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.4326,
     2.5548,
     -0.115
    ],
    "size": [
     2.0449,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.8775,
     0.24,
     -0.09
    ],
    "size": [
     2.0449,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.8775,
     0.48,
     -0.065
    ],
    "size": [
     2.0449,
     0.07,
     0.24
    ],
    "color": 14471868
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.8775,
     1.6574,
     -0.55
    ],
    "size": [
     2.0449,
     2.3548,
     0.06
    ],
    "color": 15388576,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.8775,
     0.76,
     -0.38
    ],
    "size": [
     1.595,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.8775,
     1.6574,
     -0.16
    ],
    "size": [
     2.0449,
     2.3548,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.8551,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.8775,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.9,
     1.6574,
     -0.115
    ],
    "size": [
     0.055,
     2.3548,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.8775,
     2.5548,
     -0.115
    ],
    "size": [
     2.0449,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     2.4901,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14471868
   },
   {
    "role": "door-jamb",
    "center": [
     2.4901,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.8201,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14471868
   },
   {
    "role": "door-jamb",
    "center": [
     3.8201,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     3.1551,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14471868
   },
   {
    "role": "recessed-door",
    "center": [
     3.1551,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     3.1551,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     3.1551,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     3.1551,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15388576,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     3.1551,
     2.5674,
     -0.12
    ],
    "size": [
     1.4,
     0.5348,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     3.1551,
     3.2376,
     0.035
    ],
    "size": [
     5.4898,
     0.28,
     0.1
    ],
    "color": 2501425,
    "label": "Ultimate Grooming II",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     3.1551,
     3.0228,
     0.05
    ],
    "size": [
     5.4898,
     0.055,
     0.07
    ],
    "color": 13212746,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     3.1551,
     3.64,
     0.04
    ],
    "size": [
     5.9,
     0.12,
     0.16
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     3.1551,
     2.7448,
     0.29
    ],
    "size": [
     5.4898,
     0.13,
     0.68
    ],
    "color": 2303788,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     3.1551,
     2.6448,
     0.57
    ],
    "size": [
     5.4898,
     0.18,
     0.1
    ],
    "color": 2303788,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.3251,
     5.595,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.3251,
     5.595,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.3251,
     5.045,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.1551,
     5.595,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.1551,
     5.595,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.1551,
     5.045,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.985,
     5.595,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.985,
     5.595,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.985,
     5.045,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.3251,
     9.325,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.3251,
     9.325,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.3251,
     8.775,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.1551,
     9.325,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.1551,
     9.325,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.1551,
     8.775,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.985,
     9.325,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.985,
     9.325,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.985,
     8.775,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.3251,
     13.055,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.3251,
     13.055,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.3251,
     12.505,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.1551,
     13.055,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.1551,
     13.055,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.1551,
     12.505,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.985,
     13.055,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.985,
     13.055,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.985,
     12.505,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14471868,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1525353",
  "bin": "1525353",
  "sourceName": "Ultimate Grooming",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -333.05,
    31.57
   ],
   [
    -332.75,
    10.43
   ],
   [
    -324.54,
    10.41
   ],
   [
    -324.44,
    36.62
   ],
   [
    -333.16,
    36.75
   ]
  ],
  "sourceHeight": 10.35,
  "edgeIndex": 1,
  "origin": [
   -332.75,
   10.43
  ],
  "tangent": [
   1,
   -0.0024
  ],
  "outward": [
   -0.0024,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    8.21
   ],
   "y": [
    0,
    3.45
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2668,
     1.725,
     -0.09
    ],
    "size": [
     0.5337,
     3.45,
     0.18
    ],
    "color": 8077877
   },
   {
    "role": "masonry-pier",
    "center": [
     7.9432,
     1.725,
     -0.09
    ],
    "size": [
     0.5337,
     3.45,
     0.18
    ],
    "color": 8077877
   },
   {
    "role": "header",
    "center": [
     4.105,
     3.036,
     -0.09
    ],
    "size": [
     7.1427,
     0.828,
     0.18
    ],
    "color": 8077877
   },
   {
    "role": "bulkhead",
    "center": [
     1.9693,
     0.24,
     -0.09
    ],
    "size": [
     2.8714,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.9693,
     0.48,
     -0.065
    ],
    "size": [
     2.8714,
     0.07,
     0.24
    ],
    "color": 14077110
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.9693,
     1.551,
     -0.55
    ],
    "size": [
     2.8714,
     2.142,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.9693,
     0.76,
     -0.38
    ],
    "size": [
     2.2397,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.9693,
     1.551,
     -0.16
    ],
    "size": [
     2.8714,
     2.142,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.5337,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.4908,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.4479,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.405,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.9693,
     2.342,
     -0.115
    ],
    "size": [
     2.8714,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     6.2407,
     0.24,
     -0.09
    ],
    "size": [
     2.8714,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     6.2407,
     0.48,
     -0.065
    ],
    "size": [
     2.8714,
     0.07,
     0.24
    ],
    "color": 14077110
   },
   {
    "role": "generic-interior-backing",
    "center": [
     6.2407,
     1.551,
     -0.55
    ],
    "size": [
     2.8714,
     2.142,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     6.2407,
     0.76,
     -0.38
    ],
    "size": [
     2.2397,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     6.2407,
     1.551,
     -0.16
    ],
    "size": [
     2.8714,
     2.142,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     4.805,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.7621,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     6.7193,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.6764,
     1.551,
     -0.115
    ],
    "size": [
     0.055,
     2.142,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     6.2407,
     2.342,
     -0.115
    ],
    "size": [
     2.8714,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.44,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "door-jamb",
    "center": [
     3.44,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.77,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "door-jamb",
    "center": [
     4.77,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     4.105,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "recessed-door",
    "center": [
     4.105,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     4.105,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     4.105,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     4.105,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     4.105,
     2.461,
     -0.12
    ],
    "size": [
     1.4,
     0.322,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     4.105,
     2.9946,
     0.035
    ],
    "size": [
     7.1427,
     0.28,
     0.1
    ],
    "color": 2501425,
    "label": "Ultimate Grooming",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     4.105,
     2.7959,
     0.05
    ],
    "size": [
     7.1427,
     0.055,
     0.07
    ],
    "color": 13212746,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     4.105,
     3.36,
     0.04
    ],
    "size": [
     7.6764,
     0.12,
     0.16
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     4.105,
     2.532,
     0.29
    ],
    "size": [
     7.1427,
     0.13,
     0.68
    ],
    "color": 2303788,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     4.105,
     2.432,
     0.57
    ],
    "size": [
     7.1427,
     0.18,
     0.1
    ],
    "color": 2303788,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4265,
     5.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4265,
     5.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4265,
     4.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.2122,
     5.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.2122,
     5.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.2122,
     4.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.9979,
     5.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.9979,
     5.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.9979,
     4.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.7835,
     5.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.7835,
     5.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.7835,
     4.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4265,
     8.625,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4265,
     8.625,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4265,
     8.075,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.2122,
     8.625,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.2122,
     8.625,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.2122,
     8.075,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.9979,
     8.625,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.9979,
     8.625,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.9979,
     8.075,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.7835,
     8.625,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.7835,
     8.625,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.7835,
     8.075,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1508752",
  "bin": "1508752",
  "sourceName": "Bright Minds",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -229.51,
    50.74
   ],
   [
    -229.48,
    42.4
   ],
   [
    -230.78,
    42.37
   ],
   [
    -229.97,
    11.06
   ],
   [
    -224.93,
    11.13
   ],
   [
    -225.58,
    50.8
   ]
  ],
  "sourceHeight": 5.24,
  "edgeIndex": 3,
  "origin": [
   -229.97,
   11.06
  ],
  "tangent": [
   0.9999,
   0.0139
  ],
  "outward": [
   0.0139,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.0405
   ],
   "y": [
    0,
    4.6
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1638,
     2.3,
     -0.09
    ],
    "size": [
     0.3276,
     4.6,
     0.18
    ],
    "color": 11901816
   },
   {
    "role": "masonry-pier",
    "center": [
     4.8767,
     2.3,
     -0.09
    ],
    "size": [
     0.3276,
     4.6,
     0.18
    ],
    "color": 11901816
   },
   {
    "role": "header",
    "center": [
     2.5202,
     4.048,
     -0.09
    ],
    "size": [
     4.3852,
     1.104,
     0.18
    ],
    "color": 11901816
   },
   {
    "role": "bulkhead",
    "center": [
     1.0837,
     0.24,
     -0.09
    ],
    "size": [
     1.5121,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.0837,
     0.48,
     -0.065
    ],
    "size": [
     1.5121,
     0.07,
     0.24
    ],
    "color": 14866626
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.0837,
     1.988,
     -0.55
    ],
    "size": [
     1.5121,
     3.016,
     0.06
    ],
    "color": 15456695,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.0837,
     0.76,
     -0.38
    ],
    "size": [
     1.1795,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.0837,
     1.988,
     -0.16
    ],
    "size": [
     1.5121,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3276,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.0837,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8398,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.0837,
     3.216,
     -0.115
    ],
    "size": [
     1.5121,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     3.9568,
     0.24,
     -0.09
    ],
    "size": [
     1.5121,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     3.9568,
     0.48,
     -0.065
    ],
    "size": [
     1.5121,
     0.07,
     0.24
    ],
    "color": 14866626
   },
   {
    "role": "generic-interior-backing",
    "center": [
     3.9568,
     1.988,
     -0.55
    ],
    "size": [
     1.5121,
     3.016,
     0.06
    ],
    "color": 15456695,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     3.9568,
     0.76,
     -0.38
    ],
    "size": [
     1.1795,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     3.9568,
     1.988,
     -0.16
    ],
    "size": [
     1.5121,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.2007,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.9568,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.7129,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     3.9568,
     3.216,
     -0.115
    ],
    "size": [
     1.5121,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.8748,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "door-jamb",
    "center": [
     1.8748,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.1657,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "door-jamb",
    "center": [
     3.1657,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.5202,
     0.035,
     -0.22
    ],
    "size": [
     1.3609,
     0.07,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "recessed-door",
    "center": [
     2.5202,
     1.15,
     -0.43
    ],
    "size": [
     1.2309,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.5202,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.5202,
     2.18,
     -0.395
    ],
    "size": [
     1.3609,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.5202,
     1.15,
     -0.66
    ],
    "size": [
     1.3609,
     2.3,
     0.05
    ],
    "color": 15456695,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.5202,
     2.898,
     -0.12
    ],
    "size": [
     1.3609,
     1.196,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.5202,
     3.9928,
     0.035
    ],
    "size": [
     4.3852,
     0.28,
     0.1
    ],
    "color": 2709880,
    "label": "Bright Minds",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.5202,
     3.7278,
     0.05
    ],
    "size": [
     4.3852,
     0.055,
     0.07
    ],
    "color": 15054923,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.5202,
     4.51,
     0.04
    ],
    "size": [
     4.7129,
     0.12,
     0.16
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.5202,
     3.406,
     0.29
    ],
    "size": [
     4.3852,
     0.13,
     0.68
    ],
    "color": 2247011,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.5202,
     3.306,
     0.57
    ],
    "size": [
     4.3852,
     0.18,
     0.1
    ],
    "color": 2247011,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1000277",
  "bin": "1000277",
  "sourceName": "Hijaaz",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -225.58,
    50.8
   ],
   [
    -224.93,
    11.13
   ],
   [
    -219.48,
    11.16
   ],
   [
    -220.31,
    65.85
   ],
   [
    -225.83,
    65.77
   ]
  ],
  "sourceHeight": 11.44,
  "edgeIndex": 1,
  "origin": [
   -224.93,
   11.13
  ],
  "tangent": [
   1,
   0.0055
  ],
  "outward": [
   0.0055,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.4501
   ],
   "y": [
    0,
    3.8133
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1771,
     1.9067,
     -0.09
    ],
    "size": [
     0.3543,
     3.8133,
     0.18
    ],
    "color": 8670012
   },
   {
    "role": "masonry-pier",
    "center": [
     5.273,
     1.9067,
     -0.09
    ],
    "size": [
     0.3543,
     3.8133,
     0.18
    ],
    "color": 8670012
   },
   {
    "role": "header",
    "center": [
     2.725,
     3.3557,
     -0.09
    ],
    "size": [
     4.7416,
     0.9152,
     0.18
    ],
    "color": 8670012
   },
   {
    "role": "bulkhead",
    "center": [
     1.1896,
     0.24,
     -0.09
    ],
    "size": [
     1.6708,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.1896,
     0.48,
     -0.065
    ],
    "size": [
     1.6708,
     0.07,
     0.24
    ],
    "color": 14077110
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.1896,
     1.6891,
     -0.55
    ],
    "size": [
     1.6708,
     2.4181,
     0.06
    ],
    "color": 15323038,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.1896,
     0.76,
     -0.38
    ],
    "size": [
     1.3032,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.1896,
     1.6891,
     -0.16
    ],
    "size": [
     1.6708,
     2.4181,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3543,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.1896,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.025,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.1896,
     2.6181,
     -0.115
    ],
    "size": [
     1.6708,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.2604,
     0.24,
     -0.09
    ],
    "size": [
     1.6708,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.2604,
     0.48,
     -0.065
    ],
    "size": [
     1.6708,
     0.07,
     0.24
    ],
    "color": 14077110
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.2604,
     1.6891,
     -0.55
    ],
    "size": [
     1.6708,
     2.4181,
     0.06
    ],
    "color": 15323038,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.2604,
     0.76,
     -0.38
    ],
    "size": [
     1.3032,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.2604,
     1.6891,
     -0.16
    ],
    "size": [
     1.6708,
     2.4181,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.425,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.2604,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.0958,
     1.6891,
     -0.115
    ],
    "size": [
     0.055,
     2.4181,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.2604,
     2.6181,
     -0.115
    ],
    "size": [
     1.6708,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     2.06,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "door-jamb",
    "center": [
     2.06,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.39,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "door-jamb",
    "center": [
     3.39,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.725,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14077110
   },
   {
    "role": "recessed-door",
    "center": [
     2.725,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.725,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.725,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.725,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15323038,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.725,
     2.5991,
     -0.12
    ],
    "size": [
     1.4,
     0.5981,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.725,
     3.31,
     0.035
    ],
    "size": [
     4.7416,
     0.28,
     0.1
    ],
    "color": 2833975,
    "label": "Hijaaz",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.725,
     3.0903,
     0.05
    ],
    "size": [
     4.7416,
     0.055,
     0.07
    ],
    "color": 13214555,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.725,
     3.7233,
     0.04
    ],
    "size": [
     5.0958,
     0.12,
     0.16
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.725,
     2.8081,
     0.29
    ],
    "size": [
     4.7416,
     0.13,
     0.68
    ],
    "color": 2241068,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.725,
     2.7081,
     0.57
    ],
    "size": [
     4.7416,
     0.18,
     0.1
    ],
    "color": 2241068,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.5396,
     5.72,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.5396,
     5.72,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.5396,
     5.17,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.9104,
     5.72,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.9104,
     5.72,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.9104,
     5.17,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.5396,
     9.5333,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.5396,
     9.5333,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.5396,
     8.9833,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.9104,
     9.5333,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.9104,
     9.5333,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.9104,
     8.9833,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14077110,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1002672",
  "bin": "1002672",
  "sourceName": "Temple Rainbow Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -159.85,
    38.6
   ],
   [
    -159.78,
    11.99
   ],
   [
    -154.74,
    12
   ],
   [
    -154.81,
    39.53
   ],
   [
    -159.85,
    39.54
   ]
  ],
  "sourceHeight": 12.27,
  "edgeIndex": 1,
  "origin": [
   -159.78,
   11.99
  ],
  "tangent": [
   1,
   0.002
  ],
  "outward": [
   0.002,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.04
   ],
   "y": [
    0,
    4.09
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1638,
     2.045,
     -0.09
    ],
    "size": [
     0.3276,
     4.09,
     0.18
    ],
    "color": 8668984
   },
   {
    "role": "masonry-pier",
    "center": [
     4.8762,
     2.045,
     -0.09
    ],
    "size": [
     0.3276,
     4.09,
     0.18
    ],
    "color": 8668984
   },
   {
    "role": "header",
    "center": [
     2.52,
     3.5992,
     -0.09
    ],
    "size": [
     4.3848,
     0.9816,
     0.18
    ],
    "color": 8668984
   },
   {
    "role": "bulkhead",
    "center": [
     1.0836,
     0.24,
     -0.09
    ],
    "size": [
     1.512,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.0836,
     0.48,
     -0.065
    ],
    "size": [
     1.512,
     0.07,
     0.24
    ],
    "color": 14011319
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.0836,
     1.7942,
     -0.55
    ],
    "size": [
     1.512,
     2.6284,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.0836,
     0.76,
     -0.38
    ],
    "size": [
     1.1794,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.0836,
     1.7942,
     -0.16
    ],
    "size": [
     1.512,
     2.6284,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3276,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.0836,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8396,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.0836,
     2.8284,
     -0.115
    ],
    "size": [
     1.512,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     3.9564,
     0.24,
     -0.09
    ],
    "size": [
     1.512,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     3.9564,
     0.48,
     -0.065
    ],
    "size": [
     1.512,
     0.07,
     0.24
    ],
    "color": 14011319
   },
   {
    "role": "generic-interior-backing",
    "center": [
     3.9564,
     1.7942,
     -0.55
    ],
    "size": [
     1.512,
     2.6284,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     3.9564,
     0.76,
     -0.38
    ],
    "size": [
     1.1794,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     3.9564,
     1.7942,
     -0.16
    ],
    "size": [
     1.512,
     2.6284,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.2004,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.9564,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.7124,
     1.7942,
     -0.115
    ],
    "size": [
     0.055,
     2.6284,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     3.9564,
     2.8284,
     -0.115
    ],
    "size": [
     1.512,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.8746,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "door-jamb",
    "center": [
     1.8746,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.1654,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "door-jamb",
    "center": [
     3.1654,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.52,
     0.035,
     -0.22
    ],
    "size": [
     1.3608,
     0.07,
     0.44
    ],
    "color": 14011319
   },
   {
    "role": "recessed-door",
    "center": [
     2.52,
     1.15,
     -0.43
    ],
    "size": [
     1.2308,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.52,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.52,
     2.18,
     -0.395
    ],
    "size": [
     1.3608,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.52,
     1.15,
     -0.66
    ],
    "size": [
     1.3608,
     2.3,
     0.05
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.52,
     2.7042,
     -0.12
    ],
    "size": [
     1.3608,
     0.8084,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.52,
     3.5501,
     0.035
    ],
    "size": [
     4.3848,
     0.28,
     0.1
    ],
    "color": 2902118,
    "label": "Temple Rainbow Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.52,
     3.3145,
     0.05
    ],
    "size": [
     4.3848,
     0.055,
     0.07
    ],
    "color": 14201420,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.52,
     4,
     0.04
    ],
    "size": [
     4.7124,
     0.12,
     0.16
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.52,
     3.0184,
     0.29
    ],
    "size": [
     4.3848,
     0.13,
     0.68
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.52,
     2.9184,
     0.57
    ],
    "size": [
     4.3848,
     0.18,
     0.1
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4238,
     6.135,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4238,
     6.135,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4238,
     5.585,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6162,
     6.135,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6162,
     6.135,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6162,
     5.585,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4238,
     10.225,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4238,
     10.225,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4238,
     9.675,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6162,
     10.225,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6162,
     10.225,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6162,
     9.675,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14011319,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1006772",
  "bin": "1006772",
  "sourceName": "7-Eleven",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    22.69,
    45.32
   ],
   [
    22.83,
    28.27
   ],
   [
    25.4,
    28.29
   ],
   [
    26.37,
    27.24
   ],
   [
    37.6,
    27.33
   ],
   [
    38.37,
    28.31
   ],
   [
    39.77,
    28.32
   ],
   [
    39.63,
    45.46
   ]
  ],
  "sourceHeight": 12.12,
  "edgeIndex": 3,
  "origin": [
   26.37,
   27.24
  ],
  "tangent": [
   1,
   0.008
  ],
  "outward": [
   0.008,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    11.2304
   ],
   "y": [
    0,
    4.04
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.365,
     2.02,
     -0.09
    ],
    "size": [
     0.73,
     4.04,
     0.18
    ],
    "color": 9589827
   },
   {
    "role": "masonry-pier",
    "center": [
     10.8654,
     2.02,
     -0.09
    ],
    "size": [
     0.73,
     4.04,
     0.18
    ],
    "color": 9589827
   },
   {
    "role": "header",
    "center": [
     5.6152,
     3.5552,
     -0.09
    ],
    "size": [
     9.7704,
     0.9696,
     0.18
    ],
    "color": 9589827
   },
   {
    "role": "bulkhead",
    "center": [
     2.8226,
     0.24,
     -0.09
    ],
    "size": [
     4.1852,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.8226,
     0.48,
     -0.065
    ],
    "size": [
     4.1852,
     0.07,
     0.24
    ],
    "color": 14735558
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.8226,
     1.7752,
     -0.55
    ],
    "size": [
     4.1852,
     2.5904,
     0.06
    ],
    "color": 15789014,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.8226,
     0.76,
     -0.38
    ],
    "size": [
     3.2645,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.8226,
     1.7752,
     -0.16
    ],
    "size": [
     4.1852,
     2.5904,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.73,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.125,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.5201,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.9152,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.8226,
     2.7904,
     -0.115
    ],
    "size": [
     4.1852,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     8.4078,
     0.24,
     -0.09
    ],
    "size": [
     4.1852,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     8.4078,
     0.48,
     -0.065
    ],
    "size": [
     4.1852,
     0.07,
     0.24
    ],
    "color": 14735558
   },
   {
    "role": "generic-interior-backing",
    "center": [
     8.4078,
     1.7752,
     -0.55
    ],
    "size": [
     4.1852,
     2.5904,
     0.06
    ],
    "color": 15789014,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     8.4078,
     0.76,
     -0.38
    ],
    "size": [
     3.2645,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     8.4078,
     1.7752,
     -0.16
    ],
    "size": [
     4.1852,
     2.5904,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     6.3152,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.7102,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     9.1053,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     10.5004,
     1.7752,
     -0.115
    ],
    "size": [
     0.055,
     2.5904,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     8.4078,
     2.7904,
     -0.115
    ],
    "size": [
     4.1852,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.9502,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14735558
   },
   {
    "role": "door-jamb",
    "center": [
     4.9502,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     6.2802,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14735558
   },
   {
    "role": "door-jamb",
    "center": [
     6.2802,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     5.6152,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14735558
   },
   {
    "role": "recessed-door",
    "center": [
     5.6152,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     5.6152,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     5.6152,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     5.6152,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15789014,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     5.6152,
     2.6852,
     -0.12
    ],
    "size": [
     1.4,
     0.7704,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     5.6152,
     3.5067,
     0.035
    ],
    "size": [
     9.7704,
     0.28,
     0.1
    ],
    "color": 14210248,
    "label": "7-Eleven",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     5.6152,
     3.274,
     0.05
    ],
    "size": [
     9.7704,
     0.055,
     0.07
    ],
    "color": 3046727,
    "requiresClearance": true
   },
   {
    "role": "sign-secondary-stripe",
    "center": [
     5.6152,
     3.7297,
     0.05
    ],
    "size": [
     9.7704,
     0.055,
     0.07
    ],
    "color": 14705444,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     5.6152,
     3.95,
     0.04
    ],
    "size": [
     10.5004,
     0.12,
     0.16
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     5.6152,
     2.9804,
     0.29
    ],
    "size": [
     9.7704,
     0.13,
     0.68
    ],
    "color": 2451514,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     5.6152,
     2.8804,
     0.57
    ],
    "size": [
     9.7704,
     0.18,
     0.1
    ],
    "color": 2451514,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.707,
     6.06,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.707,
     6.06,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.707,
     5.51,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6611,
     6.06,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6611,
     6.06,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6611,
     5.51,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.6152,
     6.06,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.6152,
     6.06,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.6152,
     5.51,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.5693,
     6.06,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.5693,
     6.06,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.5693,
     5.51,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.5233,
     6.06,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.5233,
     6.06,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.5233,
     5.51,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.707,
     10.1,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.707,
     10.1,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.707,
     9.55,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.6611,
     10.1,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.6611,
     10.1,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.6611,
     9.55,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.6152,
     10.1,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.6152,
     10.1,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.6152,
     9.55,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.5693,
     10.1,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.5693,
     10.1,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.5693,
     9.55,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.5233,
     10.1,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.5233,
     10.1,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.5233,
     9.55,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14735558,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1007161",
  "bin": "1007161",
  "sourceName": "Captain Hook's",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -251.11,
    10.86
   ],
   [
    -251.64,
    42.3
   ],
   [
    -256.55,
    42.29
   ],
   [
    -256.25,
    10.85
   ]
  ],
  "sourceHeight": 12.54,
  "edgeIndex": 3,
  "origin": [
   -256.25,
   10.85
  ],
  "tangent": [
   1,
   0.0019
  ],
  "outward": [
   0.0019,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.14
   ],
   "y": [
    0,
    4.18
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1671,
     2.09,
     -0.09
    ],
    "size": [
     0.3341,
     4.18,
     0.18
    ],
    "color": 9063742
   },
   {
    "role": "masonry-pier",
    "center": [
     4.973,
     2.09,
     -0.09
    ],
    "size": [
     0.3341,
     4.18,
     0.18
    ],
    "color": 9063742
   },
   {
    "role": "header",
    "center": [
     2.57,
     3.6784,
     -0.09
    ],
    "size": [
     4.4718,
     1.0032,
     0.18
    ],
    "color": 9063742
   },
   {
    "role": "bulkhead",
    "center": [
     1.1051,
     0.24,
     -0.09
    ],
    "size": [
     1.542,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.1051,
     0.48,
     -0.065
    ],
    "size": [
     1.542,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.1051,
     1.8284,
     -0.55
    ],
    "size": [
     1.542,
     2.6968,
     0.06
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.1051,
     0.76,
     -0.38
    ],
    "size": [
     1.2028,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.1051,
     1.8284,
     -0.16
    ],
    "size": [
     1.542,
     2.6968,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3341,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.1051,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8761,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.1051,
     2.8968,
     -0.115
    ],
    "size": [
     1.542,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.0349,
     0.24,
     -0.09
    ],
    "size": [
     1.542,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.0349,
     0.48,
     -0.065
    ],
    "size": [
     1.542,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.0349,
     1.8284,
     -0.55
    ],
    "size": [
     1.542,
     2.6968,
     0.06
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.0349,
     0.76,
     -0.38
    ],
    "size": [
     1.2028,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.0349,
     1.8284,
     -0.16
    ],
    "size": [
     1.542,
     2.6968,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.2639,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.0349,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.8059,
     1.8284,
     -0.115
    ],
    "size": [
     0.055,
     2.6968,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.0349,
     2.8968,
     -0.115
    ],
    "size": [
     1.542,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.9111,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     1.9111,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.2289,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     3.2289,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.57,
     0.035,
     -0.22
    ],
    "size": [
     1.3878,
     0.07,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "recessed-door",
    "center": [
     2.57,
     1.15,
     -0.43
    ],
    "size": [
     1.2578,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.57,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.57,
     2.18,
     -0.395
    ],
    "size": [
     1.3878,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.57,
     1.15,
     -0.66
    ],
    "size": [
     1.3878,
     2.3,
     0.05
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.57,
     2.7384,
     -0.12
    ],
    "size": [
     1.3878,
     0.8768,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.57,
     3.6282,
     0.035
    ],
    "size": [
     4.4718,
     0.28,
     0.1
    ],
    "color": 2374485,
    "label": "Captain Hook's",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.57,
     3.3875,
     0.05
    ],
    "size": [
     4.4718,
     0.055,
     0.07
    ],
    "color": 14239803,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.57,
     4.09,
     0.04
    ],
    "size": [
     4.8059,
     0.12,
     0.16
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.57,
     3.0868,
     0.29
    ],
    "size": [
     4.4718,
     0.13,
     0.68
    ],
    "color": 1846850,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.57,
     2.9868,
     0.57
    ],
    "size": [
     4.4718,
     0.18,
     0.1
    ],
    "color": 1846850,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4521,
     6.27,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4521,
     6.27,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4521,
     5.72,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.688,
     6.27,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.688,
     6.27,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.688,
     5.72,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4521,
     10.45,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4521,
     10.45,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4521,
     9.9,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.688,
     10.45,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.688,
     10.45,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.688,
     9.9,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1508955",
  "bin": "1508955",
  "sourceName": "Captain Hook's West",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -251.11,
    10.86
   ],
   [
    -245.92,
    10.87
   ],
   [
    -245.97,
    29.84
   ],
   [
    -245.94,
    42.31
   ],
   [
    -251.64,
    42.3
   ]
  ],
  "sourceHeight": 12.02,
  "edgeIndex": 0,
  "origin": [
   -251.11,
   10.86
  ],
  "tangent": [
   1,
   0.0019
  ],
  "outward": [
   0.0019,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.19
   ],
   "y": [
    0,
    4.0067
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1687,
     2.0033,
     -0.09
    ],
    "size": [
     0.3374,
     4.0067,
     0.18
    ],
    "color": 8537913
   },
   {
    "role": "masonry-pier",
    "center": [
     5.0213,
     2.0033,
     -0.09
    ],
    "size": [
     0.3374,
     4.0067,
     0.18
    ],
    "color": 8537913
   },
   {
    "role": "header",
    "center": [
     2.595,
     3.5259,
     -0.09
    ],
    "size": [
     4.5153,
     0.9616,
     0.18
    ],
    "color": 8537913
   },
   {
    "role": "bulkhead",
    "center": [
     1.1162,
     0.24,
     -0.09
    ],
    "size": [
     1.5577,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.1162,
     0.48,
     -0.065
    ],
    "size": [
     1.5577,
     0.07,
     0.24
    ],
    "color": 13945524
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.1162,
     1.7625,
     -0.55
    ],
    "size": [
     1.5577,
     2.5651,
     0.06
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.1162,
     0.76,
     -0.38
    ],
    "size": [
     1.215,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.1162,
     1.7625,
     -0.16
    ],
    "size": [
     1.5577,
     2.5651,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3374,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.1162,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.895,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.1162,
     2.7651,
     -0.115
    ],
    "size": [
     1.5577,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.0738,
     0.24,
     -0.09
    ],
    "size": [
     1.5577,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.0738,
     0.48,
     -0.065
    ],
    "size": [
     1.5577,
     0.07,
     0.24
    ],
    "color": 13945524
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.0738,
     1.7625,
     -0.55
    ],
    "size": [
     1.5577,
     2.5651,
     0.06
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.0738,
     0.76,
     -0.38
    ],
    "size": [
     1.215,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.0738,
     1.7625,
     -0.16
    ],
    "size": [
     1.5577,
     2.5651,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.295,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.0738,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.8527,
     1.7625,
     -0.115
    ],
    "size": [
     0.055,
     2.5651,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.0738,
     2.7651,
     -0.115
    ],
    "size": [
     1.5577,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.93,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13945524
   },
   {
    "role": "door-jamb",
    "center": [
     1.93,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.26,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13945524
   },
   {
    "role": "door-jamb",
    "center": [
     3.26,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.595,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 13945524
   },
   {
    "role": "recessed-door",
    "center": [
     2.595,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.595,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.595,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.595,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15782556,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.595,
     2.6725,
     -0.12
    ],
    "size": [
     1.4,
     0.7451,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.595,
     3.4778,
     0.035
    ],
    "size": [
     4.5153,
     0.28,
     0.1
    ],
    "color": 2374485,
    "label": "Captain Hook's West",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.595,
     3.247,
     0.05
    ],
    "size": [
     4.5153,
     0.055,
     0.07
    ],
    "color": 14239803,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.595,
     3.9167,
     0.04
    ],
    "size": [
     4.8527,
     0.12,
     0.16
    ],
    "color": 13945524,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.595,
     2.9551,
     0.29
    ],
    "size": [
     4.5153,
     0.13,
     0.68
    ],
    "color": 1846850,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.595,
     2.8551,
     0.57
    ],
    "size": [
     4.5153,
     0.18,
     0.1
    ],
    "color": 1846850,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4662,
     6.01,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4662,
     6.01,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4662,
     5.46,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945524,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.7238,
     6.01,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.7238,
     6.01,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.7238,
     5.46,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945524,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.4662,
     10.0167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.4662,
     10.0167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.4662,
     9.4667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945524,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.7238,
     10.0167,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.7238,
     10.0167,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.7238,
     9.4667,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945524,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1002634",
  "bin": "1002634",
  "sourceName": "Temple Rainbow",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -149.66,
    20.48
   ],
   [
    -150.22,
    20.48
   ],
   [
    -150.26,
    33.74
   ],
   [
    -154.79,
    33.73
   ],
   [
    -154.74,
    12
   ],
   [
    -153.78,
    12
   ],
   [
    -153.78,
    11.31
   ],
   [
    -150.59,
    11.32
   ],
   [
    -150.59,
    11.83
   ],
   [
    -149.64,
    11.83
   ]
  ],
  "sourceHeight": 16.2,
  "edgeIndex": 6,
  "origin": [
   -153.78,
   11.31
  ],
  "tangent": [
   1,
   0.0031
  ],
  "outward": [
   0.0031,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    3.19
   ],
   "y": [
    0,
    4.05
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.14,
     2.025,
     -0.09
    ],
    "size": [
     0.28,
     4.05,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "masonry-pier",
    "center": [
     3.05,
     2.025,
     -0.09
    ],
    "size": [
     0.28,
     4.05,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "header",
    "center": [
     1.595,
     3.564,
     -0.09
    ],
    "size": [
     2.63,
     0.972,
     0.18
    ],
    "color": 9260092
   },
   {
    "role": "bulkhead",
    "center": [
     0.7222,
     0.24,
     -0.09
    ],
    "size": [
     0.8844,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     0.7222,
     0.48,
     -0.065
    ],
    "size": [
     0.8844,
     0.07,
     0.24
    ],
    "color": 14340284
   },
   {
    "role": "generic-interior-backing",
    "center": [
     0.7222,
     1.779,
     -0.55
    ],
    "size": [
     0.8844,
     2.598,
     0.06
    ],
    "color": 15783851,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     0.7222,
     0.76,
     -0.38
    ],
    "size": [
     0.6898,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     0.7222,
     1.779,
     -0.16
    ],
    "size": [
     0.8844,
     2.598,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.28,
     1.779,
     -0.115
    ],
    "size": [
     0.055,
     2.598,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.1644,
     1.779,
     -0.115
    ],
    "size": [
     0.055,
     2.598,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     0.7222,
     2.798,
     -0.115
    ],
    "size": [
     0.8844,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     2.4678,
     0.24,
     -0.09
    ],
    "size": [
     0.8844,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.4678,
     0.48,
     -0.065
    ],
    "size": [
     0.8844,
     0.07,
     0.24
    ],
    "color": 14340284
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.4678,
     1.779,
     -0.55
    ],
    "size": [
     0.8844,
     2.598,
     0.06
    ],
    "color": 15783851,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.4678,
     0.76,
     -0.38
    ],
    "size": [
     0.6898,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.4678,
     1.779,
     -0.16
    ],
    "size": [
     0.8844,
     2.598,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     2.0257,
     1.779,
     -0.115
    ],
    "size": [
     0.055,
     2.598,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.91,
     1.779,
     -0.115
    ],
    "size": [
     0.055,
     2.598,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.4678,
     2.798,
     -0.115
    ],
    "size": [
     0.8844,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.1994,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "door-jamb",
    "center": [
     1.1994,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     1.9907,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "door-jamb",
    "center": [
     1.9907,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     1.595,
     0.035,
     -0.22
    ],
    "size": [
     0.8613,
     0.07,
     0.44
    ],
    "color": 14340284
   },
   {
    "role": "recessed-door",
    "center": [
     1.595,
     1.15,
     -0.43
    ],
    "size": [
     0.7313,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     1.595,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     1.595,
     2.18,
     -0.395
    ],
    "size": [
     0.8613,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     1.595,
     1.15,
     -0.66
    ],
    "size": [
     0.8613,
     2.3,
     0.05
    ],
    "color": 15783851,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     1.595,
     2.689,
     -0.12
    ],
    "size": [
     0.8613,
     0.778,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     1.595,
     3.5154,
     0.035
    ],
    "size": [
     2.63,
     0.28,
     0.1
    ],
    "color": 2902118,
    "label": "Temple Rainbow",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     1.595,
     3.2821,
     0.05
    ],
    "size": [
     2.63,
     0.055,
     0.07
    ],
    "color": 14201420,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     1.595,
     3.96,
     0.04
    ],
    "size": [
     2.91,
     0.12,
     0.16
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     1.595,
     2.988,
     0.29
    ],
    "size": [
     2.63,
     0.13,
     0.68
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     1.595,
     2.888,
     0.57
    ],
    "size": [
     2.63,
     0.18,
     0.1
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.595,
     6.075,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.595,
     6.075,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.595,
     5.525,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.595,
     10.125,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.595,
     10.125,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.595,
     9.575,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.595,
     14.175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.595,
     14.175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.595,
     13.625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14340284,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1050694",
  "bin": "1050694",
  "sourceName": "Cure Discount Pharmacy",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -386.86,
    35.49
   ],
   [
    -386.78,
    10.04
   ],
   [
    -376.25,
    10.16
   ],
   [
    -376.66,
    35.64
   ]
  ],
  "sourceHeight": 10.62,
  "edgeIndex": 1,
  "origin": [
   -386.78,
   10.04
  ],
  "tangent": [
   0.9999,
   0.0114
  ],
  "outward": [
   0.0114,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    10.5307
   ],
   "y": [
    0,
    3.54
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.3422,
     1.77,
     -0.09
    ],
    "size": [
     0.6845,
     3.54,
     0.18
    ],
    "color": 9393475
   },
   {
    "role": "masonry-pier",
    "center": [
     10.1884,
     1.77,
     -0.09
    ],
    "size": [
     0.6845,
     3.54,
     0.18
    ],
    "color": 9393475
   },
   {
    "role": "header",
    "center": [
     5.2653,
     3.1152,
     -0.09
    ],
    "size": [
     9.1617,
     0.8496,
     0.18
    ],
    "color": 9393475
   },
   {
    "role": "bulkhead",
    "center": [
     2.6249,
     0.24,
     -0.09
    ],
    "size": [
     3.8808,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.6249,
     0.48,
     -0.065
    ],
    "size": [
     3.8808,
     0.07,
     0.24
    ],
    "color": 14209212
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.6249,
     1.5852,
     -0.55
    ],
    "size": [
     3.8808,
     2.2104,
     0.06
    ],
    "color": 14479595,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.6249,
     0.76,
     -0.38
    ],
    "size": [
     3.0271,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.6249,
     1.5852,
     -0.16
    ],
    "size": [
     3.8808,
     2.2104,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.6845,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.9781,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.2717,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.5653,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.6249,
     2.4104,
     -0.115
    ],
    "size": [
     3.8808,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     7.9058,
     0.24,
     -0.09
    ],
    "size": [
     3.8808,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     7.9058,
     0.48,
     -0.065
    ],
    "size": [
     3.8808,
     0.07,
     0.24
    ],
    "color": 14209212
   },
   {
    "role": "generic-interior-backing",
    "center": [
     7.9058,
     1.5852,
     -0.55
    ],
    "size": [
     3.8808,
     2.2104,
     0.06
    ],
    "color": 14479595,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     7.9058,
     0.76,
     -0.38
    ],
    "size": [
     3.0271,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     7.9058,
     1.5852,
     -0.16
    ],
    "size": [
     3.8808,
     2.2104,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     5.9653,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.259,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.5526,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     9.8462,
     1.5852,
     -0.115
    ],
    "size": [
     0.055,
     2.2104,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     7.9058,
     2.4104,
     -0.115
    ],
    "size": [
     3.8808,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.6003,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "door-jamb",
    "center": [
     4.6003,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     5.9303,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "door-jamb",
    "center": [
     5.9303,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     5.2653,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14209212
   },
   {
    "role": "recessed-door",
    "center": [
     5.2653,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     5.2653,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     5.2653,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     5.2653,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 14479595,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     5.2653,
     2.4952,
     -0.12
    ],
    "size": [
     1.4,
     0.3904,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     5.2653,
     3.0727,
     0.035
    ],
    "size": [
     9.1617,
     0.28,
     0.1
    ],
    "color": 1993560,
    "label": "Cure Discount Pharmacy",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     5.2653,
     2.8688,
     0.05
    ],
    "size": [
     9.1617,
     0.055,
     0.07
    ],
    "color": 14209990,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     5.2653,
     3.45,
     0.04
    ],
    "size": [
     9.8462,
     0.12,
     0.16
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     5.2653,
     2.6004,
     0.29
    ],
    "size": [
     9.1617,
     0.13,
     0.68
    ],
    "color": 1594438,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     5.2653,
     2.5004,
     0.57
    ],
    "size": [
     9.1617,
     0.18,
     0.1
    ],
    "color": 1594438,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6007,
     5.31,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6007,
     5.31,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6007,
     4.76,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.433,
     5.31,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.433,
     5.31,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.433,
     4.76,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.2653,
     5.31,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.2653,
     5.31,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.2653,
     4.76,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.0977,
     5.31,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.0977,
     5.31,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.0977,
     4.76,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.93,
     5.31,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.93,
     5.31,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.93,
     4.76,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6007,
     8.85,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6007,
     8.85,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6007,
     8.3,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.433,
     8.85,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.433,
     8.85,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.433,
     8.3,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.2653,
     8.85,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.2653,
     8.85,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.2653,
     8.3,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.0977,
     8.85,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.0977,
     8.85,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.0977,
     8.3,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.93,
     8.85,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.93,
     8.85,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.93,
     8.3,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14209212,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1000278",
  "bin": "1000278",
  "sourceName": "K&L Fresh Donuts",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -219.48,
    11.16
   ],
   [
    -190.11,
    11.52
   ],
   [
    -189.92,
    11.52
   ],
   [
    -187.84,
    11.55
   ],
   [
    -188.11,
    43.54
   ],
   [
    -214.44,
    43.22
   ],
   [
    -214.73,
    65.93
   ],
   [
    -220.31,
    65.85
   ]
  ],
  "sourceHeight": 11.71,
  "edgeIndex": 0,
  "origin": [
   -219.48,
   11.16
  ],
  "tangent": [
   0.9999,
   0.0123
  ],
  "outward": [
   0.0123,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    29.3722
   ],
   "y": [
    0,
    3.9033
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.9546,
     1.9517,
     -0.09
    ],
    "size": [
     1.9092,
     3.9033,
     0.18
    ],
    "color": 10049603
   },
   {
    "role": "masonry-pier",
    "center": [
     28.4176,
     1.9517,
     -0.09
    ],
    "size": [
     1.9092,
     3.9033,
     0.18
    ],
    "color": 10049603
   },
   {
    "role": "header",
    "center": [
     14.6861,
     3.4349,
     -0.09
    ],
    "size": [
     25.5538,
     0.9368,
     0.18
    ],
    "color": 10049603
   },
   {
    "role": "bulkhead",
    "center": [
     7.9476,
     0.24,
     -0.09
    ],
    "size": [
     12.0769,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     7.9476,
     0.48,
     -0.065
    ],
    "size": [
     12.0769,
     0.07,
     0.24
    ],
    "color": 14669248
   },
   {
    "role": "generic-interior-backing",
    "center": [
     7.9476,
     1.7233,
     -0.55
    ],
    "size": [
     12.0769,
     2.4865,
     0.06
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     7.9476,
     0.76,
     -0.38
    ],
    "size": [
     9.42,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     7.9476,
     1.7233,
     -0.16
    ],
    "size": [
     12.0769,
     2.4865,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     1.9092,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.9284,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.9476,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     10.9669,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     13.9861,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     7.9476,
     2.6865,
     -0.115
    ],
    "size": [
     12.0769,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     21.4246,
     0.24,
     -0.09
    ],
    "size": [
     12.0769,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     21.4246,
     0.48,
     -0.065
    ],
    "size": [
     12.0769,
     0.07,
     0.24
    ],
    "color": 14669248
   },
   {
    "role": "generic-interior-backing",
    "center": [
     21.4246,
     1.7233,
     -0.55
    ],
    "size": [
     12.0769,
     2.4865,
     0.06
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     21.4246,
     0.76,
     -0.38
    ],
    "size": [
     9.42,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     21.4246,
     1.7233,
     -0.16
    ],
    "size": [
     12.0769,
     2.4865,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     15.3861,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     18.4053,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     21.4246,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     24.4438,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     27.463,
     1.7233,
     -0.115
    ],
    "size": [
     0.055,
     2.4865,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     21.4246,
     2.6865,
     -0.115
    ],
    "size": [
     12.0769,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     14.0211,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "door-jamb",
    "center": [
     14.0211,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     15.3511,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "door-jamb",
    "center": [
     15.3511,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     14.6861,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "recessed-door",
    "center": [
     14.6861,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     14.6861,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     14.6861,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     14.6861,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 16043936,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     14.6861,
     2.6333,
     -0.12
    ],
    "size": [
     1.4,
     0.6665,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     14.6861,
     3.3881,
     0.035
    ],
    "size": [
     25.5538,
     0.28,
     0.1
    ],
    "color": 7289646,
    "label": "K&L Fresh Donuts",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     14.6861,
     3.1633,
     0.05
    ],
    "size": [
     25.5538,
     0.055,
     0.07
    ],
    "color": 14922076,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     14.6861,
     3.8133,
     0.04
    ],
    "size": [
     27.463,
     0.12,
     0.16
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     14.6861,
     2.8765,
     0.29
    ],
    "size": [
     25.5538,
     0.13,
     0.68
    ],
    "color": 6041124,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     14.6861,
     2.7765,
     0.57
    ],
    "size": [
     25.5538,
     0.18,
     0.1
    ],
    "color": 6041124,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.7345,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.7345,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.7345,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.385,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.385,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.385,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     11.0356,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     11.0356,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     11.0356,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     14.6861,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     14.6861,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     14.6861,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     18.3366,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     18.3366,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     18.3366,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     21.9872,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     21.9872,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     21.9872,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     25.6377,
     5.855,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     25.6377,
     5.855,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     25.6377,
     5.305,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.7345,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.7345,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.7345,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.385,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.385,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.385,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     11.0356,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     11.0356,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     11.0356,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     14.6861,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     14.6861,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     14.6861,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     18.3366,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     18.3366,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     18.3366,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     21.9872,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     21.9872,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     21.9872,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     25.6377,
     9.7583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     25.6377,
     9.7583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     25.6377,
     9.2083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1002660",
  "bin": "1002660",
  "sourceName": "Temple Rainbow Shop",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -159.78,
    11.99
   ],
   [
    -159.85,
    38.6
   ],
   [
    -164.17,
    38.59
   ],
   [
    -164.17,
    39.55
   ],
   [
    -170.6,
    39.56
   ],
   [
    -170.53,
    11.97
   ]
  ],
  "sourceHeight": 11.75,
  "edgeIndex": 5,
  "origin": [
   -170.53,
   11.97
  ],
  "tangent": [
   1,
   0.0019
  ],
  "outward": [
   0.0019,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    10.75
   ],
   "y": [
    0,
    3.9167
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.3494,
     1.9583,
     -0.09
    ],
    "size": [
     0.6988,
     3.9167,
     0.18
    ],
    "color": 9852483
   },
   {
    "role": "masonry-pier",
    "center": [
     10.4006,
     1.9583,
     -0.09
    ],
    "size": [
     0.6988,
     3.9167,
     0.18
    ],
    "color": 9852483
   },
   {
    "role": "header",
    "center": [
     5.375,
     3.4467,
     -0.09
    ],
    "size": [
     9.3525,
     0.94,
     0.18
    ],
    "color": 9852483
   },
   {
    "role": "bulkhead",
    "center": [
     2.6869,
     0.24,
     -0.09
    ],
    "size": [
     3.9763,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.6869,
     0.48,
     -0.065
    ],
    "size": [
     3.9763,
     0.07,
     0.24
    ],
    "color": 14472126
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.6869,
     1.7283,
     -0.55
    ],
    "size": [
     3.9763,
     2.4967,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.6869,
     0.76,
     -0.38
    ],
    "size": [
     3.1015,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.6869,
     1.7283,
     -0.16
    ],
    "size": [
     3.9763,
     2.4967,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.6988,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.0242,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.3496,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.675,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.6869,
     2.6967,
     -0.115
    ],
    "size": [
     3.9763,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     8.0631,
     0.24,
     -0.09
    ],
    "size": [
     3.9763,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     8.0631,
     0.48,
     -0.065
    ],
    "size": [
     3.9763,
     0.07,
     0.24
    ],
    "color": 14472126
   },
   {
    "role": "generic-interior-backing",
    "center": [
     8.0631,
     1.7283,
     -0.55
    ],
    "size": [
     3.9763,
     2.4967,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     8.0631,
     0.76,
     -0.38
    ],
    "size": [
     3.1015,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     8.0631,
     1.7283,
     -0.16
    ],
    "size": [
     3.9763,
     2.4967,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     6.075,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.4004,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.7258,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     10.0513,
     1.7283,
     -0.115
    ],
    "size": [
     0.055,
     2.4967,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     8.0631,
     2.6967,
     -0.115
    ],
    "size": [
     3.9763,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.71,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14472126
   },
   {
    "role": "door-jamb",
    "center": [
     4.71,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     6.04,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14472126
   },
   {
    "role": "door-jamb",
    "center": [
     6.04,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     5.375,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14472126
   },
   {
    "role": "recessed-door",
    "center": [
     5.375,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     5.375,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     5.375,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     5.375,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     5.375,
     2.6383,
     -0.12
    ],
    "size": [
     1.4,
     0.6767,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     5.375,
     3.3997,
     0.035
    ],
    "size": [
     9.3525,
     0.28,
     0.1
    ],
    "color": 2902118,
    "label": "Temple Rainbow Shop",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     5.375,
     3.1741,
     0.05
    ],
    "size": [
     9.3525,
     0.055,
     0.07
    ],
    "color": 14201420,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     5.375,
     3.8267,
     0.04
    ],
    "size": [
     10.0513,
     0.12,
     0.16
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     5.375,
     2.8867,
     0.29
    ],
    "size": [
     9.3525,
     0.13,
     0.68
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     5.375,
     2.7867,
     0.57
    ],
    "size": [
     9.3525,
     0.18,
     0.1
    ],
    "color": 2440018,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.634,
     5.875,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.634,
     5.875,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.634,
     5.325,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.5045,
     5.875,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.5045,
     5.875,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.5045,
     5.325,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.375,
     5.875,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.375,
     5.875,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.375,
     5.325,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.2455,
     5.875,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.2455,
     5.875,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.2455,
     5.325,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.116,
     5.875,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.116,
     5.875,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.116,
     5.325,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.634,
     9.7917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.634,
     9.7917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.634,
     9.2417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.5045,
     9.7917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.5045,
     9.7917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.5045,
     9.2417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.375,
     9.7917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.375,
     9.7917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.375,
     9.2417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.2455,
     9.7917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.2455,
     9.7917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.2455,
     9.2417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     9.116,
     9.7917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     9.116,
     9.7917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     9.116,
     9.2417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14472126,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1525354",
  "bin": "1525354",
  "sourceName": "Eli Chinese & American",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -345.1,
    28.62
   ],
   [
    -344.92,
    9.51
   ],
   [
    -339.13,
    9.55
   ],
   [
    -339.04,
    20.33
   ],
   [
    -339.91,
    20.36
   ],
   [
    -340.12,
    32.04
   ],
   [
    -341.61,
    33.44
   ],
   [
    -343.46,
    33.36
   ],
   [
    -345,
    31.77
   ]
  ],
  "sourceHeight": 16.02,
  "edgeIndex": 1,
  "origin": [
   -344.92,
   9.51
  ],
  "tangent": [
   1,
   0.0069
  ],
  "outward": [
   0.0069,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    5.7901
   ],
   "y": [
    0,
    4.005
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.1882,
     2.0025,
     -0.09
    ],
    "size": [
     0.3764,
     4.005,
     0.18
    ],
    "color": 10049860
   },
   {
    "role": "masonry-pier",
    "center": [
     5.602,
     2.0025,
     -0.09
    ],
    "size": [
     0.3764,
     4.005,
     0.18
    ],
    "color": 10049860
   },
   {
    "role": "header",
    "center": [
     2.8951,
     3.5244,
     -0.09
    ],
    "size": [
     5.0374,
     0.9612,
     0.18
    ],
    "color": 10049860
   },
   {
    "role": "bulkhead",
    "center": [
     1.2857,
     0.24,
     -0.09
    ],
    "size": [
     1.8187,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.2857,
     0.48,
     -0.065
    ],
    "size": [
     1.8187,
     0.07,
     0.24
    ],
    "color": 14669248
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.2857,
     1.7619,
     -0.55
    ],
    "size": [
     1.8187,
     2.5638,
     0.06
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.2857,
     0.76,
     -0.38
    ],
    "size": [
     1.4186,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.2857,
     1.7619,
     -0.16
    ],
    "size": [
     1.8187,
     2.5638,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.3764,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.2857,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     2.1951,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.2857,
     2.7638,
     -0.115
    ],
    "size": [
     1.8187,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     4.5044,
     0.24,
     -0.09
    ],
    "size": [
     1.8187,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     4.5044,
     0.48,
     -0.065
    ],
    "size": [
     1.8187,
     0.07,
     0.24
    ],
    "color": 14669248
   },
   {
    "role": "generic-interior-backing",
    "center": [
     4.5044,
     1.7619,
     -0.55
    ],
    "size": [
     1.8187,
     2.5638,
     0.06
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     4.5044,
     0.76,
     -0.38
    ],
    "size": [
     1.4186,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     4.5044,
     1.7619,
     -0.16
    ],
    "size": [
     1.8187,
     2.5638,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     3.5951,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.5044,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.4138,
     1.7619,
     -0.115
    ],
    "size": [
     0.055,
     2.5638,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     4.5044,
     2.7638,
     -0.115
    ],
    "size": [
     1.8187,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     2.2301,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "door-jamb",
    "center": [
     2.2301,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.5601,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "door-jamb",
    "center": [
     3.5601,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     2.8951,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14669248
   },
   {
    "role": "recessed-door",
    "center": [
     2.8951,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     2.8951,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     2.8951,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     2.8951,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15911309,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     2.8951,
     2.6719,
     -0.12
    ],
    "size": [
     1.4,
     0.7438,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     2.8951,
     3.4763,
     0.035
    ],
    "size": [
     5.0374,
     0.28,
     0.1
    ],
    "color": 8136996,
    "label": "Eli Chinese & American",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     2.8951,
     3.2457,
     0.05
    ],
    "size": [
     5.0374,
     0.055,
     0.07
    ],
    "color": 14856780,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     2.8951,
     3.915,
     0.04
    ],
    "size": [
     5.4138,
     0.12,
     0.16
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     2.8951,
     2.9538,
     0.29
    ],
    "size": [
     5.0374,
     0.13,
     0.68
    ],
    "color": 6889757,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     2.8951,
     2.8538,
     0.57
    ],
    "size": [
     5.0374,
     0.18,
     0.1
    ],
    "color": 6889757,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6357,
     6.0075,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6357,
     6.0075,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6357,
     5.4575,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.1544,
     6.0075,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.1544,
     6.0075,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.1544,
     5.4575,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6357,
     10.0125,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6357,
     10.0125,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6357,
     9.4625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.1544,
     10.0125,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.1544,
     10.0125,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.1544,
     9.4625,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6357,
     14.0175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6357,
     14.0175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6357,
     13.4675,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     4.1544,
     14.0175,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     4.1544,
     14.0175,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     4.1544,
     13.4675,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14669248,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1546934",
  "bin": "1546934",
  "sourceName": "2508-10 N Broad Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -724.88,
    10
   ],
   [
    -724.63,
    64.56
   ],
   [
    -732.85,
    64.59
   ],
   [
    -732.84,
    50.27
   ],
   [
    -735.97,
    50.26
   ],
   [
    -735.96,
    46.53
   ],
   [
    -740.49,
    46.53
   ],
   [
    -740.56,
    45.18
   ],
   [
    -747.73,
    45.13
   ],
   [
    -747.29,
    9.94
   ]
  ],
  "sourceHeight": 8.84,
  "edgeIndex": 9,
  "origin": [
   -747.29,
   9.94
  ],
  "tangent": [
   1,
   0.0027
  ],
  "outward": [
   0.0027,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    22.4101
   ],
   "y": [
    0,
    4.42
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.7283,
     2.21,
     -0.09
    ],
    "size": [
     1.4567,
     4.42,
     0.18
    ],
    "color": 8077621
   },
   {
    "role": "masonry-pier",
    "center": [
     21.6818,
     2.21,
     -0.09
    ],
    "size": [
     1.4567,
     4.42,
     0.18
    ],
    "color": 8077621
   },
   {
    "role": "header",
    "center": [
     11.205,
     3.8896,
     -0.09
    ],
    "size": [
     19.4968,
     1.0608,
     0.18
    ],
    "color": 8077621
   },
   {
    "role": "bulkhead",
    "center": [
     5.9808,
     0.24,
     -0.09
    ],
    "size": [
     9.0484,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     5.9808,
     0.48,
     -0.065
    ],
    "size": [
     9.0484,
     0.07,
     0.24
    ],
    "color": 13813682
   },
   {
    "role": "generic-interior-backing",
    "center": [
     5.9808,
     1.9196,
     -0.55
    ],
    "size": [
     9.0484,
     2.8792,
     0.06
    ],
    "color": 15257768,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     5.9808,
     0.76,
     -0.38
    ],
    "size": [
     7.0577,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     5.9808,
     1.9196,
     -0.16
    ],
    "size": [
     9.0484,
     2.8792,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     1.4567,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.7188,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.9808,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.2429,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     10.505,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     5.9808,
     3.0792,
     -0.115
    ],
    "size": [
     9.0484,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     16.4292,
     0.24,
     -0.09
    ],
    "size": [
     9.0484,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     16.4292,
     0.48,
     -0.065
    ],
    "size": [
     9.0484,
     0.07,
     0.24
    ],
    "color": 13813682
   },
   {
    "role": "generic-interior-backing",
    "center": [
     16.4292,
     1.9196,
     -0.55
    ],
    "size": [
     9.0484,
     2.8792,
     0.06
    ],
    "color": 15257768,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     16.4292,
     0.76,
     -0.38
    ],
    "size": [
     7.0577,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     16.4292,
     1.9196,
     -0.16
    ],
    "size": [
     9.0484,
     2.8792,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     11.905,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     14.1671,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     16.4292,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     18.6913,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     20.9534,
     1.9196,
     -0.115
    ],
    "size": [
     0.055,
     2.8792,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     16.4292,
     3.0792,
     -0.115
    ],
    "size": [
     9.0484,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     10.54,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13813682
   },
   {
    "role": "door-jamb",
    "center": [
     10.54,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     11.87,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13813682
   },
   {
    "role": "door-jamb",
    "center": [
     11.87,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     11.205,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 13813682
   },
   {
    "role": "recessed-door",
    "center": [
     11.205,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     11.205,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     11.205,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     11.205,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15257768,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     11.205,
     2.8296,
     -0.12
    ],
    "size": [
     1.4,
     1.0592,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     11.205,
     3.8366,
     0.035
    ],
    "size": [
     19.4968,
     0.28,
     0.1
    ],
    "color": 3878701,
    "label": "2508-10 N Broad Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     11.205,
     3.582,
     0.05
    ],
    "size": [
     19.4968,
     0.055,
     0.07
    ],
    "color": 13946040,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     11.205,
     4.33,
     0.04
    ],
    "size": [
     20.9534,
     0.12,
     0.16
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     11.205,
     3.2692,
     0.29
    ],
    "size": [
     19.4968,
     0.13,
     0.68
    ],
    "color": 3286564,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     11.205,
     3.1692,
     0.57
    ],
    "size": [
     19.4968,
     0.18,
     0.1
    ],
    "color": 3286564,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     2.8493,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     2.8493,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     2.8493,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.6345,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.6345,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.6345,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.4198,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.4198,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.4198,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     11.205,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     11.205,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     11.205,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     13.9903,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     13.9903,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     13.9903,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     16.7755,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     16.7755,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     16.7755,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     19.5608,
     6.63,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     19.5608,
     6.63,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     19.5608,
     6.08,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13813682,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1546940",
  "bin": "1546940",
  "sourceName": "2512 N Broad Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -747.29,
    9.94
   ],
   [
    -747.73,
    45.13
   ],
   [
    -740.56,
    45.18
   ],
   [
    -740.49,
    46.53
   ],
   [
    -741.27,
    46.53
   ],
   [
    -741.34,
    64.59
   ],
   [
    -754.86,
    64.54
   ],
   [
    -755.08,
    9.92
   ]
  ],
  "sourceHeight": 10.19,
  "edgeIndex": 7,
  "origin": [
   -755.08,
   9.92
  ],
  "tangent": [
   1,
   0.0026
  ],
  "outward": [
   0.0026,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    7.79
   ],
   "y": [
    0,
    3.3967
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.2532,
     1.6983,
     -0.09
    ],
    "size": [
     0.5064,
     3.3967,
     0.18
    ],
    "color": 11572338
   },
   {
    "role": "masonry-pier",
    "center": [
     7.5368,
     1.6983,
     -0.09
    ],
    "size": [
     0.5064,
     3.3967,
     0.18
    ],
    "color": 11572338
   },
   {
    "role": "header",
    "center": [
     3.895,
     2.9891,
     -0.09
    ],
    "size": [
     6.7773,
     0.8152,
     0.18
    ],
    "color": 11572338
   },
   {
    "role": "bulkhead",
    "center": [
     1.8507,
     0.24,
     -0.09
    ],
    "size": [
     2.6887,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     1.8507,
     0.48,
     -0.065
    ],
    "size": [
     2.6887,
     0.07,
     0.24
    ],
    "color": 14866626
   },
   {
    "role": "generic-interior-backing",
    "center": [
     1.8507,
     1.5307,
     -0.55
    ],
    "size": [
     2.6887,
     2.1015,
     0.06
    ],
    "color": 15652520,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     1.8507,
     0.76,
     -0.38
    ],
    "size": [
     2.0972,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     1.8507,
     1.5307,
     -0.16
    ],
    "size": [
     2.6887,
     2.1015,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.5064,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.8507,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.195,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     1.8507,
     2.3015,
     -0.115
    ],
    "size": [
     2.6887,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     5.9393,
     0.24,
     -0.09
    ],
    "size": [
     2.6887,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     5.9393,
     0.48,
     -0.065
    ],
    "size": [
     2.6887,
     0.07,
     0.24
    ],
    "color": 14866626
   },
   {
    "role": "generic-interior-backing",
    "center": [
     5.9393,
     1.5307,
     -0.55
    ],
    "size": [
     2.6887,
     2.1015,
     0.06
    ],
    "color": 15652520,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     5.9393,
     0.76,
     -0.38
    ],
    "size": [
     2.0972,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     5.9393,
     1.5307,
     -0.16
    ],
    "size": [
     2.6887,
     2.1015,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     4.595,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     5.9393,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.2837,
     1.5307,
     -0.115
    ],
    "size": [
     0.055,
     2.1015,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     5.9393,
     2.3015,
     -0.115
    ],
    "size": [
     2.6887,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     3.23,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "door-jamb",
    "center": [
     3.23,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.56,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "door-jamb",
    "center": [
     4.56,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     3.895,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14866626
   },
   {
    "role": "recessed-door",
    "center": [
     3.895,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     3.895,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     3.895,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     3.895,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15652520,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     3.895,
     2.4407,
     -0.12
    ],
    "size": [
     1.4,
     0.2815,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     3.895,
     2.9483,
     0.035
    ],
    "size": [
     6.7773,
     0.28,
     0.1
    ],
    "color": 2507830,
    "label": "2512 N Broad Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     3.895,
     2.7527,
     0.05
    ],
    "size": [
     6.7773,
     0.055,
     0.07
    ],
    "color": 14208697,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     3.895,
     3.3067,
     0.04
    ],
    "size": [
     7.2837,
     0.12,
     0.16
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     3.895,
     2.4915,
     0.29
    ],
    "size": [
     6.7773,
     0.13,
     0.68
    ],
    "color": 2045483,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     3.895,
     2.3915,
     0.57
    ],
    "size": [
     6.7773,
     0.18,
     0.1
    ],
    "color": 2045483,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6359,
     5.095,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6359,
     5.095,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6359,
     4.545,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.895,
     5.095,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.895,
     5.095,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.895,
     4.545,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.1541,
     5.095,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.1541,
     5.095,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.1541,
     4.545,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.6359,
     8.4917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.6359,
     8.4917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.6359,
     7.9417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.895,
     8.4917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.895,
     8.4917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.895,
     7.9417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     6.1541,
     8.4917,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     6.1541,
     8.4917,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     6.1541,
     7.9417,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14866626,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1546929",
  "bin": "1546929",
  "sourceName": "2520-22 N Broad Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -794.64,
    9.75
   ],
   [
    -794.49,
    9.75
   ],
   [
    -794.51,
    8.74
   ],
   [
    -788.96,
    8.73
   ],
   [
    -788.93,
    9.72
   ],
   [
    -778.41,
    9.86
   ],
   [
    -778.43,
    64.46
   ],
   [
    -793.57,
    64.41
   ]
  ],
  "sourceHeight": 9.68,
  "edgeIndex": 4,
  "origin": [
   -788.93,
   9.72
  ],
  "tangent": [
   0.9999,
   0.0133
  ],
  "outward": [
   0.0133,
   -0.9999
  ],
  "replaceWallSpan": {
   "u": [
    0,
    10.5209
   ],
   "y": [
    0,
    4.6
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.3419,
     2.3,
     -0.09
    ],
    "size": [
     0.6839,
     4.6,
     0.18
    ],
    "color": 7949631
   },
   {
    "role": "masonry-pier",
    "center": [
     10.179,
     2.3,
     -0.09
    ],
    "size": [
     0.6839,
     4.6,
     0.18
    ],
    "color": 7949631
   },
   {
    "role": "header",
    "center": [
     5.2605,
     4.048,
     -0.09
    ],
    "size": [
     9.1532,
     1.104,
     0.18
    ],
    "color": 7949631
   },
   {
    "role": "bulkhead",
    "center": [
     2.6222,
     0.24,
     -0.09
    ],
    "size": [
     3.8766,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     2.6222,
     0.48,
     -0.065
    ],
    "size": [
     3.8766,
     0.07,
     0.24
    ],
    "color": 13945783
   },
   {
    "role": "generic-interior-backing",
    "center": [
     2.6222,
     1.988,
     -0.55
    ],
    "size": [
     3.8766,
     3.016,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     2.6222,
     0.76,
     -0.38
    ],
    "size": [
     3.0238,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     2.6222,
     1.988,
     -0.16
    ],
    "size": [
     3.8766,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     0.6839,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     1.9761,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.2683,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     4.5605,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     2.6222,
     3.216,
     -0.115
    ],
    "size": [
     3.8766,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     7.8988,
     0.24,
     -0.09
    ],
    "size": [
     3.8766,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     7.8988,
     0.48,
     -0.065
    ],
    "size": [
     3.8766,
     0.07,
     0.24
    ],
    "color": 13945783
   },
   {
    "role": "generic-interior-backing",
    "center": [
     7.8988,
     1.988,
     -0.55
    ],
    "size": [
     3.8766,
     3.016,
     0.06
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     7.8988,
     0.76,
     -0.38
    ],
    "size": [
     3.0238,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     7.8988,
     1.988,
     -0.16
    ],
    "size": [
     3.8766,
     3.016,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     5.9605,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     7.2527,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.5449,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     9.8371,
     1.988,
     -0.115
    ],
    "size": [
     0.055,
     3.016,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     7.8988,
     3.216,
     -0.115
    ],
    "size": [
     3.8766,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     4.5955,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13945783
   },
   {
    "role": "door-jamb",
    "center": [
     4.5955,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     5.9255,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 13945783
   },
   {
    "role": "door-jamb",
    "center": [
     5.9255,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     5.2605,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 13945783
   },
   {
    "role": "recessed-door",
    "center": [
     5.2605,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     5.2605,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     5.2605,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     5.2605,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15586210,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     5.2605,
     2.898,
     -0.12
    ],
    "size": [
     1.4,
     1.196,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     5.2605,
     3.9928,
     0.035
    ],
    "size": [
     9.1532,
     0.28,
     0.1
    ],
    "color": 4926247,
    "label": "2520-22 N Broad Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     5.2605,
     3.7278,
     0.05
    ],
    "size": [
     9.1532,
     0.055,
     0.07
    ],
    "color": 13945526,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     5.2605,
     4.51,
     0.04
    ],
    "size": [
     9.8371,
     0.12,
     0.16
    ],
    "color": 13945783,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     5.2605,
     3.406,
     0.29
    ],
    "size": [
     9.1532,
     0.13,
     0.68
    ],
    "color": 4006430,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     5.2605,
     3.306,
     0.57
    ],
    "size": [
     9.1532,
     0.18,
     0.1
    ],
    "color": 4006430,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     1.5992,
     7.26,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     1.5992,
     7.26,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     1.5992,
     6.71,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945783,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     3.4298,
     7.26,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     3.4298,
     7.26,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     3.4298,
     6.71,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945783,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.2605,
     7.26,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.2605,
     7.26,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.2605,
     6.71,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945783,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     7.0911,
     7.26,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     7.0911,
     7.26,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     7.0911,
     6.71,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945783,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.9217,
     7.26,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.9217,
     7.26,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.9217,
     6.71,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 13945783,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 },
 {
  "id": "li-1546936",
  "bin": "1546936",
  "sourceName": "2514-18 N Broad Retail",
  "evidence": "AG-authored profile; street edge inferred from source polygon, interior typological",
  "sourceRing": [
   [
    -755.08,
    9.92
   ],
   [
    -754.86,
    64.54
   ],
   [
    -778.43,
    64.46
   ],
   [
    -778.41,
    9.86
   ]
  ],
  "sourceHeight": 11.35,
  "edgeIndex": 3,
  "origin": [
   -778.41,
   9.86
  ],
  "tangent": [
   1,
   0.0026
  ],
  "outward": [
   0.0026,
   -1
  ],
  "replaceWallSpan": {
   "u": [
    0,
    23.3301
   ],
   "y": [
    0,
    3.7833
   ],
   "retainUpperWall": true,
   "requiresExactShellEdgeCut": true
  },
  "parts": [
   {
    "role": "masonry-pier",
    "center": [
     0.7582,
     1.8917,
     -0.09
    ],
    "size": [
     1.5165,
     3.7833,
     0.18
    ],
    "color": 9129021
   },
   {
    "role": "masonry-pier",
    "center": [
     22.5718,
     1.8917,
     -0.09
    ],
    "size": [
     1.5165,
     3.7833,
     0.18
    ],
    "color": 9129021
   },
   {
    "role": "header",
    "center": [
     11.665,
     3.3293,
     -0.09
    ],
    "size": [
     20.2972,
     0.908,
     0.18
    ],
    "color": 9129021
   },
   {
    "role": "bulkhead",
    "center": [
     6.2407,
     0.24,
     -0.09
    ],
    "size": [
     9.4486,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     6.2407,
     0.48,
     -0.065
    ],
    "size": [
     9.4486,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     6.2407,
     1.6777,
     -0.55
    ],
    "size": [
     9.4486,
     2.3953,
     0.06
    ],
    "color": 15785146,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     6.2407,
     0.76,
     -0.38
    ],
    "size": [
     7.3699,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     6.2407,
     1.6777,
     -0.16
    ],
    "size": [
     9.4486,
     2.3953,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     1.5165,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     3.8786,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     6.2407,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     8.6029,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     10.965,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     6.2407,
     2.5953,
     -0.115
    ],
    "size": [
     9.4486,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "bulkhead",
    "center": [
     17.0893,
     0.24,
     -0.09
    ],
    "size": [
     9.4486,
     0.48,
     0.18
    ],
    "color": 3882820
   },
   {
    "role": "sill",
    "center": [
     17.0893,
     0.48,
     -0.065
    ],
    "size": [
     9.4486,
     0.07,
     0.24
    ],
    "color": 14208696
   },
   {
    "role": "generic-interior-backing",
    "center": [
     17.0893,
     1.6777,
     -0.55
    ],
    "size": [
     9.4486,
     2.3953,
     0.06
    ],
    "color": 15785146,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "display-counter",
    "center": [
     17.0893,
     0.76,
     -0.38
    ],
    "size": [
     7.3699,
     0.37,
     0.18
    ],
    "color": 4864816
   },
   {
    "role": "display-glazing",
    "center": [
     17.0893,
     1.6777,
     -0.16
    ],
    "size": [
     9.4486,
     2.3953,
     0.035
    ],
    "color": 8821927,
    "material": "glass",
    "opacity": 0.34
   },
   {
    "role": "mullion",
    "center": [
     12.365,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     14.7272,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     17.0893,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     19.4515,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "mullion",
    "center": [
     21.8136,
     1.6777,
     -0.115
    ],
    "size": [
     0.055,
     2.3953,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "transom",
    "center": [
     17.0893,
     2.5953,
     -0.115
    ],
    "size": [
     9.4486,
     0.07,
     0.075
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     11,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     11,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-reveal",
    "center": [
     12.33,
     1.15,
     -0.22
    ],
    "size": [
     0.07,
     2.3,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "door-jamb",
    "center": [
     12.33,
     1.15,
     -0.43
    ],
    "size": [
     0.055,
     2.3,
     0.08
    ],
    "color": 2896440
   },
   {
    "role": "entry-threshold",
    "center": [
     11.665,
     0.035,
     -0.22
    ],
    "size": [
     1.4,
     0.07,
     0.44
    ],
    "color": 14208696
   },
   {
    "role": "recessed-door",
    "center": [
     11.665,
     1.15,
     -0.43
    ],
    "size": [
     1.27,
     2.22,
     0.045
    ],
    "color": 5466743,
    "material": "glass",
    "opacity": 0.5
   },
   {
    "role": "door-center-mullion",
    "center": [
     11.665,
     1.15,
     -0.395
    ],
    "size": [
     0.055,
     2.3,
     0.06
    ],
    "color": 2896440
   },
   {
    "role": "door-transom",
    "center": [
     11.665,
     2.18,
     -0.395
    ],
    "size": [
     1.4,
     0.065,
     0.07
    ],
    "color": 2896440
   },
   {
    "role": "entry-interior-backing",
    "center": [
     11.665,
     1.15,
     -0.66
    ],
    "size": [
     1.4,
     2.3,
     0.05
    ],
    "color": 15785146,
    "material": "interior",
    "nightEmissive": 0.65
   },
   {
    "role": "entry-upper-panel",
    "center": [
     11.665,
     2.5877,
     -0.12
    ],
    "size": [
     1.4,
     0.5753,
     0.16
    ],
    "color": 2896440
   },
   {
    "role": "sign-fascia",
    "center": [
     11.665,
     3.2839,
     0.035
    ],
    "size": [
     20.2972,
     0.28,
     0.1
    ],
    "color": 3422784,
    "label": "2514-18 N Broad Retail",
    "requiresClearance": true
   },
   {
    "role": "sign-accent",
    "center": [
     11.665,
     3.066,
     0.05
    ],
    "size": [
     20.2972,
     0.055,
     0.07
    ],
    "color": 13149018,
    "requiresClearance": true
   },
   {
    "role": "cornice",
    "center": [
     11.665,
     3.6933,
     0.04
    ],
    "size": [
     21.8136,
     0.12,
     0.16
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "awning-canopy",
    "center": [
     11.665,
     2.7853,
     0.29
    ],
    "size": [
     20.2972,
     0.13,
     0.68
    ],
    "color": 2764596,
    "requiresClearance": true
   },
   {
    "role": "awning-valance",
    "center": [
     11.665,
     2.6853,
     0.57
    ],
    "size": [
     20.2972,
     0.18,
     0.1
    ],
    "color": 2764596,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     2.9663,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     2.9663,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     2.9663,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.8658,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.8658,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.8658,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.7654,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.7654,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.7654,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     11.665,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     11.665,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     11.665,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     14.5646,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     14.5646,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     14.5646,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     17.4642,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     17.4642,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     17.4642,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     20.3638,
     5.675,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     20.3638,
     5.675,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     20.3638,
     5.125,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     2.9663,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     2.9663,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     2.9663,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     5.8658,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     5.8658,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     5.8658,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     8.7654,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     8.7654,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     8.7654,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     11.665,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     11.665,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     11.665,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     14.5646,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0.35,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     14.5646,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     14.5646,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     17.4642,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     17.4642,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     17.4642,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   },
   {
    "role": "upper-glazing",
    "center": [
     20.3638,
     9.4583,
     0.025
    ],
    "size": [
     0.94,
     1.04,
     0.04
    ],
    "color": 6386558,
    "material": "upperGlass",
    "nightEmissive": 0,
    "requiresClearance": true
   },
   {
    "role": "upper-mullion",
    "center": [
     20.3638,
     9.4583,
     0.055
    ],
    "size": [
     0.045,
     1.04,
     0.035
    ],
    "color": 2896440,
    "requiresClearance": true
   },
   {
    "role": "upper-sill",
    "center": [
     20.3638,
     8.9083,
     0.055
    ],
    "size": [
     1.02,
     0.075,
     0.12
    ],
    "color": 14208696,
    "requiresClearance": true
   }
  ],
  "activation": "requires existing mounted ID and exact ring/height match; never creates a shell or owner"
 }
];
export const PUBLIC_REALM = [
 {
  "id": "osm-450683442",
  "name": "15th Street Lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    343.6,
    129.2
   ],
   [
    351,
    129.4
   ],
   [
    393.9,
    130.4
   ],
   [
    396.5,
    15.5
   ],
   [
    346.2,
    14.3
   ]
  ],
  "sourceArea": 5786.9,
  "ground": {
   "ring": [
    [
     343.6,
     129.2
    ],
    [
     351,
     129.4
    ],
    [
     393.9,
     130.4
    ],
    [
     396.5,
     15.5
    ],
    [
     346.2,
     14.3
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     349.5,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     348.25,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     350.75,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     352.6,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     351.35,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     353.85,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     355.7,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     354.45,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     356.95,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     358.8,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     357.55,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     360.05,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     361.9,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     360.65,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     363.15,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     365,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     363.75,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     366.25,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     368.1,
     -0.155,
     19.5
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     366.85,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     369.35,
     -0.219,
     17.4
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-786026732",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -6,
    -107.1
   ],
   [
    -6.4,
    -76.3
   ],
   [
    -16,
    -76.5
   ],
   [
    -65.5,
    -77.1
   ],
   [
    -65.1,
    -107.8
   ]
  ],
  "sourceArea": 1818.1,
  "ground": {
   "ring": [
    [
     -6,
     -107.1
    ],
    [
     -6.4,
     -76.3
    ],
    [
     -16,
     -76.5
    ],
    [
     -65.5,
     -77.1
    ],
    [
     -65.1,
     -107.8
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -62.7,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -63.95,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -61.45,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -59.6,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -60.85,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -58.35,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -56.5,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -57.75,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -55.25,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -53.4,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -54.65,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -52.15,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -50.3,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -51.55,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -49.05,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -47.2,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -48.45,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -45.95,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -44.1,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -45.35,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -42.85,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -41,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -42.25,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -39.75,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -37.9,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -39.15,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -36.65,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -34.8,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -36.05,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -33.55,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -31.7,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -32.95,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -30.45,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -28.6,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -29.85,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -27.35,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -25.5,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -26.75,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -24.25,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -22.4,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -23.65,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -21.15,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -19.3,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -20.55,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -18.05,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -16.2,
     -0.155,
     -102.6
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -17.45,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -14.95,
     -0.219,
     -104.7
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-909202913",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -447.4,
    11.1
   ],
   [
    -447.6,
    37.5
   ],
   [
    -433.8,
    37.6
   ],
   [
    -433.9,
    44.6
   ],
   [
    -409.2,
    44.8
   ],
   [
    -409.1,
    33.4
   ],
   [
    -434.8,
    33.2
   ],
   [
    -434.7,
    11.2
   ]
  ],
  "sourceArea": 623,
  "ground": {
   "ring": [
    [
     -447.4,
     11.1
    ],
    [
     -447.6,
     37.5
    ],
    [
     -433.8,
     37.6
    ],
    [
     -433.9,
     44.6
    ],
    [
     -409.2,
     44.8
    ],
    [
     -409.1,
     33.4
    ],
    [
     -434.8,
     33.2
    ],
    [
     -434.7,
     11.2
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -444.8,
     -0.155,
     16.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -446.05,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -443.55,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -441.7,
     -0.155,
     16.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -442.95,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -440.45,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -438.6,
     -0.155,
     16.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -439.85,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -437.35,
     -0.219,
     14.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-909202919",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -500.3,
    11.2
   ],
   [
    -518.3,
    11.2
   ],
   [
    -518.3,
    32.7
   ],
   [
    -500.4,
    32.8
   ]
  ],
  "sourceArea": 386.4,
  "ground": {
   "ring": [
    [
     -500.3,
     11.2
    ],
    [
     -518.3,
     11.2
    ],
    [
     -518.3,
     32.7
    ],
    [
     -500.4,
     32.8
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -515.5,
     -0.155,
     16.4
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -516.75,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -514.25,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -512.4,
     -0.155,
     16.4
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -513.65,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -511.15,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -509.3,
     -0.155,
     16.4
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -510.55,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -508.05,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -506.2,
     -0.155,
     16.4
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -507.45,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -504.95,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -503.1,
     -0.155,
     16.4
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -504.35,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -501.85,
     -0.219,
     14.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-909447805",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -350.6,
    65.9
   ],
   [
    -350.5,
    38.8
   ],
   [
    -313.2,
    38.9
   ],
   [
    -313.1,
    66
   ]
  ],
  "sourceArea": 1011.9,
  "ground": {
   "ring": [
    [
     -350.6,
     65.9
    ],
    [
     -350.5,
     38.8
    ],
    [
     -313.2,
     38.9
    ],
    [
     -313.1,
     66
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -347.8,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -349.05,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -346.55,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -344.7,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -345.95,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -343.45,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -341.6,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -342.85,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -340.35,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -338.5,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -339.75,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -337.25,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -335.4,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -336.65,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -334.15,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -332.3,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -333.55,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -331.05,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -329.2,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -330.45,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -327.95,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -326.1,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -327.35,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -324.85,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -323,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -324.25,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -321.75,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -319.9,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -321.15,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -318.65,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -316.8,
     -0.155,
     44
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -318.05,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -315.55,
     -0.219,
     41.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-911080589",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -723,
    -24.6
   ],
   [
    -789.2,
    -24.7
   ],
   [
    -789,
    -49.8
   ],
   [
    -772.4,
    -49.4
   ],
   [
    -772.8,
    -71.8
   ],
   [
    -798.1,
    -71
   ],
   [
    -803.4,
    -77
   ],
   [
    -764.7,
    -105.5
   ],
   [
    -765.4,
    -83.6
   ],
   [
    -723.4,
    -83.4
   ]
  ],
  "sourceArea": 3967.7,
  "ground": {
   "ring": [
    [
     -723,
     -24.6
    ],
    [
     -789.2,
     -24.7
    ],
    [
     -789,
     -49.8
    ],
    [
     -772.4,
     -49.4
    ],
    [
     -772.8,
     -71.8
    ],
    [
     -798.1,
     -71
    ],
    [
     -803.4,
     -77
    ],
    [
     -764.7,
     -105.5
    ],
    [
     -765.4,
     -83.6
    ],
    [
     -723.4,
     -83.4
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-911080590",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -883.2,
    -61
   ],
   [
    -884.5,
    -63.5
   ],
   [
    -853,
    -81.2
   ],
   [
    -850.4,
    -77.9
   ],
   [
    -834.8,
    -88.1
   ],
   [
    -834.8,
    -51.2
   ],
   [
    -847,
    -57.5
   ],
   [
    -847,
    -61.2
   ]
  ],
  "sourceArea": 823,
  "ground": {
   "ring": [
    [
     -883.2,
     -61
    ],
    [
     -884.5,
     -63.5
    ],
    [
     -853,
     -81.2
    ],
    [
     -850.4,
     -77.9
    ],
    [
     -834.8,
     -88.1
    ],
    [
     -834.8,
     -51.2
    ],
    [
     -847,
     -57.5
    ],
    [
     -847,
     -61.2
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-964435643",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -931.1,
    177.7
   ],
   [
    -931.3,
    195.7
   ],
   [
    -871.4,
    196.2
   ],
   [
    -871.2,
    178.1
   ]
  ],
  "sourceArea": 1083.4,
  "ground": {
   "ring": [
    [
     -931.1,
     177.7
    ],
    [
     -931.3,
     195.7
    ],
    [
     -871.4,
     196.2
    ],
    [
     -871.2,
     178.1
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -928.5,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -929.75,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -927.25,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -925.4,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -926.65,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -924.15,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -922.3,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -923.55,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -921.05,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -919.2,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -920.45,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -917.95,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -916.1,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -917.35,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -914.85,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -913,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -914.25,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -911.75,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -909.9,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -911.15,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -908.65,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -906.8,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -908.05,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -905.55,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -903.7,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -904.95,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -902.45,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -900.6,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -901.85,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -899.35,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -897.5,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -898.75,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -896.25,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -894.4,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -895.65,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -893.15,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -891.3,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -892.55,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -890.05,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -888.2,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -889.45,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -886.95,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -885.1,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -886.35,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -883.85,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -882,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -883.25,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -880.75,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -878.9,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -880.15,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -877.65,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -875.8,
     -0.155,
     182.9
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -877.05,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -874.55,
     -0.219,
     180.8
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-973544569",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    8.1,
    37.3
   ],
   [
    22.3,
    37.4
   ],
   [
    22.4,
    26.8
   ],
   [
    18.3,
    26.7
   ],
   [
    17.1,
    25.7
   ],
   [
    17.1,
    22.9
   ],
   [
    19.5,
    20.6
   ],
   [
    19.9,
    20.9
   ],
   [
    19.9,
    26.2
   ],
   [
    40.6,
    26.3
   ],
   [
    40.7,
    12.1
   ],
   [
    9.5,
    12.1
   ],
   [
    9.5,
    27.1
   ],
   [
    8.2,
    28
   ]
  ],
  "sourceArea": 580.7,
  "ground": {
   "ring": [
    [
     8.1,
     37.3
    ],
    [
     22.3,
     37.4
    ],
    [
     22.4,
     26.8
    ],
    [
     18.3,
     26.7
    ],
    [
     17.1,
     25.7
    ],
    [
     17.1,
     22.9
    ],
    [
     19.5,
     20.6
    ],
    [
     19.9,
     20.9
    ],
    [
     19.9,
     26.2
    ],
    [
     40.6,
     26.3
    ],
    [
     40.7,
     12.1
    ],
    [
     9.5,
     12.1
    ],
    [
     9.5,
     27.1
    ],
    [
     8.2,
     28
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     10.9,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     9.65,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     12.15,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     14,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     12.75,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     15.25,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     17.1,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     15.85,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     18.35,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     20.2,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     18.95,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     21.45,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     23.3,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     22.05,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     24.55,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     26.4,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     25.15,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     27.65,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     29.5,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     28.25,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     30.75,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     32.6,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     31.35,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     33.85,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     35.7,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     34.45,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     36.95,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     38.8,
     -0.155,
     17.3
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     37.55,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     40.05,
     -0.219,
     15.2
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-973544668",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    125,
    193.6
   ],
   [
    125,
    186.2
   ],
   [
    124.5,
    185.9
   ],
   [
    124,
    185.9
   ],
   [
    124,
    181.5
   ],
   [
    125.3,
    174
   ],
   [
    136.2,
    173.5
   ],
   [
    138.2,
    180.3
   ],
   [
    138.2,
    187.9
   ],
   [
    136.8,
    189.2
   ],
   [
    136.8,
    193.7
   ]
  ],
  "sourceArea": 255.6,
  "ground": {
   "ring": [
    [
     125,
     193.6
    ],
    [
     125,
     186.2
    ],
    [
     124.5,
     185.9
    ],
    [
     124,
     185.9
    ],
    [
     124,
     181.5
    ],
    [
     125.3,
     174
    ],
    [
     136.2,
     173.5
    ],
    [
     138.2,
     180.3
    ],
    [
     138.2,
     187.9
    ],
    [
     136.8,
     189.2
    ],
    [
     136.8,
     193.7
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     126.8,
     -0.155,
     178.7
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     125.55,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     128.05,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     129.9,
     -0.155,
     178.7
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     128.65,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     131.15,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     133,
     -0.155,
     178.7
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     131.75,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     134.25,
     -0.219,
     176.6
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-973625204",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -242.1,
    115.5
   ],
   [
    -219.4,
    115.7
   ],
   [
    -219,
    96.8
   ],
   [
    -239.1,
    97
   ],
   [
    -239.2,
    102.7
   ],
   [
    -239.8,
    103.6
   ],
   [
    -242.2,
    104.1
   ]
  ],
  "sourceArea": 408.1,
  "ground": {
   "ring": [
    [
     -242.1,
     115.5
    ],
    [
     -219.4,
     115.7
    ],
    [
     -219,
     96.8
    ],
    [
     -239.1,
     97
    ],
    [
     -239.2,
     102.7
    ],
    [
     -239.8,
     103.6
    ],
    [
     -242.2,
     104.1
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -236.3,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -237.55,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -235.05,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -233.2,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -234.45,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -231.95,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -230.1,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -231.35,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -228.85,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -227,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -228.25,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -225.75,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -223.9,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -225.15,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -222.65,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -220.8,
     -0.155,
     102
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -222.05,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -219.55,
     -0.219,
     99.9
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "osm-973971932",
  "name": "parking-lot",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -894.9,
    -138.3
   ],
   [
    -894.8,
    -164.8
   ],
   [
    -896.2,
    -164.7
   ],
   [
    -896.6,
    -186
   ],
   [
    -880.7,
    -186.4
   ],
   [
    -808.3,
    -185.9
   ],
   [
    -811.5,
    -167
   ],
   [
    -832.9,
    -150.8
   ],
   [
    -827,
    -142.2
   ],
   [
    -838.1,
    -134.2
   ],
   [
    -897.7,
    -106
   ],
   [
    -897.7,
    -112.8
   ],
   [
    -895.2,
    -113
   ],
   [
    -895,
    -128.8
   ],
   [
    -896.1,
    -129.5
   ],
   [
    -896,
    -133.5
   ],
   [
    -892,
    -133.4
   ],
   [
    -890.4,
    -134.1
   ],
   [
    -889.4,
    -135.6
   ],
   [
    -889.3,
    -137.2
   ],
   [
    -890.1,
    -138.5
   ]
  ],
  "sourceArea": 4658.7,
  "ground": {
   "ring": [
    [
     -894.9,
     -138.3
    ],
    [
     -894.8,
     -164.8
    ],
    [
     -896.2,
     -164.7
    ],
    [
     -896.6,
     -186
    ],
    [
     -880.7,
     -186.4
    ],
    [
     -808.3,
     -185.9
    ],
    [
     -811.5,
     -167
    ],
    [
     -832.9,
     -150.8
    ],
    [
     -827,
     -142.2
    ],
    [
     -838.1,
     -134.2
    ],
    [
     -897.7,
     -106
    ],
    [
     -897.7,
     -112.8
    ],
    [
     -895.2,
     -113
    ],
    [
     -895,
     -128.8
    ],
    [
     -896.1,
     -129.5
    ],
    [
     -896,
     -133.5
    ],
    [
     -892,
     -133.4
    ],
    [
     -890.4,
     -134.1
    ],
    [
     -889.4,
     -135.6
    ],
    [
     -889.3,
     -137.2
    ],
    [
     -890.1,
     -138.5
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -894.9,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -896.15,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -893.65,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -891.8,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -893.05,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -890.55,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -888.7,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -889.95,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -887.45,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -885.6,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -886.85,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -884.35,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -882.5,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -883.75,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -881.25,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -879.4,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -880.65,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -878.15,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -876.3,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -877.55,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -875.05,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -873.2,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -874.45,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -871.95,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -870.1,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -871.35,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -868.85,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -867,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -868.25,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -865.75,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -863.9,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -865.15,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -862.65,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -860.8,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -862.05,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -859.55,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -857.7,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -858.95,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -856.45,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -854.6,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -855.85,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -853.35,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -851.5,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -852.75,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -850.25,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -848.4,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -849.65,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -847.15,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -845.3,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -846.55,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -844.05,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -842.2,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -843.45,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -840.95,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -839.1,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -840.35,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -837.85,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -836,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -837.25,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -834.75,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -832.9,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -834.15,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -831.65,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -829.8,
     -0.155,
     -181.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -831.05,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -828.55,
     -0.219,
     -183.3
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "vac-356087",
  "name": "2528 N BROAD ST",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -818.5,
    10
   ],
   [
    -810.8,
    10
   ],
   [
    -811.5,
    64.3
   ],
   [
    -819.1,
    64.2
   ]
  ],
  "sourceArea": 415.1,
  "ground": {
   "ring": [
    [
     -818.5,
     10
    ],
    [
     -810.8,
     10
    ],
    [
     -811.5,
     64.3
    ],
    [
     -819.1,
     64.2
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -816.3,
     -0.155,
     15.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -817.55,
     -0.219,
     13.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -815.05,
     -0.219,
     13.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -813.2,
     -0.155,
     15.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -814.45,
     -0.219,
     13.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -811.95,
     -0.219,
     13.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "vac-517092",
  "name": "2326-30 N BROAD ST",
  "kind": "parking-lot",
  "sourceRing": [
   [
    -449.1,
    11
   ],
   [
    -436,
    11
   ],
   [
    -436.3,
    38.4
   ],
   [
    -449.6,
    38.4
   ]
  ],
  "sourceArea": 361.2,
  "ground": {
   "ring": [
    [
     -449.1,
     11
    ],
    [
     -436,
     11
    ],
    [
     -436.3,
     38.4
    ],
    [
     -449.6,
     38.4
    ]
   ],
   "color": 4277320,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "wheel-stop",
    "center": [
     -446.8,
     -0.155,
     16.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -448.05,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -445.55,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -443.7,
     -0.155,
     16.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -444.95,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -442.45,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "wheel-stop",
    "center": [
     -440.6,
     -0.155,
     16.2
    ],
    "size": [
     1.75,
     0.14,
     0.22
    ],
    "color": 12894388
   },
   {
    "role": "stall-stripe",
    "center": [
     -441.85,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   },
   {
    "role": "stall-stripe",
    "center": [
     -439.35,
     -0.219,
     14.1
    ],
    "size": [
     0.1,
     0.012,
     5
    ],
    "color": 14736849
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "corridor-vac-2400-broad",
  "name": "AG West Broad meadow 1",
  "kind": "meadow",
  "sourceRing": [
   [
    -533,
    9.8
   ],
   [
    -582,
    9.8
   ],
   [
    -582,
    35
   ],
   [
    -533,
    35
   ]
  ],
  "sourceArea": null,
  "ground": {
   "ring": [
    [
     -533,
     9.8
    ],
    [
     -582,
     9.8
    ],
    [
     -582,
     35
    ],
    [
     -533,
     35
    ]
   ],
   "color": 5135426,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "pedestrian-path-panel",
    "center": [
     -579,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -576,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -573,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -570,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -567,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -564,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -561,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -558,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -555,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -552,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -549,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -546,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -543,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -540,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -537,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "landscape-planter",
    "center": [
     -578,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -578,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -571,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -571,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -564,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -564,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -557,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -557,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -550,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -550,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -543,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -543,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "corridor-vac-2420-broad",
  "name": "AG West Broad meadow 2",
  "kind": "meadow",
  "sourceRing": [
   [
    -585,
    9.8
   ],
   [
    -634,
    9.8
   ],
   [
    -634,
    35
   ],
   [
    -585,
    35
   ]
  ],
  "sourceArea": null,
  "ground": {
   "ring": [
    [
     -585,
     9.8
    ],
    [
     -634,
     9.8
    ],
    [
     -634,
     35
    ],
    [
     -585,
     35
    ]
   ],
   "color": 4675132,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "pedestrian-path-panel",
    "center": [
     -631,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -628,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -625,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -622,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -619,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -616,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -613,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -610,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -607,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -604,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -601,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -598,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -595,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -592,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -589,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "landscape-planter",
    "center": [
     -630,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -630,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -623,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -623,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -616,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -616,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -609,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -609,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -602,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -602,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -595,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -595,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 },
 {
  "id": "corridor-vac-2440-broad",
  "name": "AG West Broad meadow 3",
  "kind": "meadow",
  "sourceRing": [
   [
    -637,
    9.8
   ],
   [
    -686.5,
    9.8
   ],
   [
    -686.5,
    35
   ],
   [
    -637,
    35
   ]
  ],
  "sourceArea": null,
  "ground": {
   "ring": [
    [
     -637,
     9.8
    ],
    [
     -686.5,
     9.8
    ],
    [
     -686.5,
     35
    ],
    [
     -637,
     35
    ]
   ],
   "color": 5398597,
   "top": -0.225,
   "sourceViewerTop": 0.114,
   "requiresSupportedTerrain": true
  },
  "parts": [
   {
    "role": "pedestrian-path-panel",
    "center": [
     -683.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -680.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -677.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -674.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -671.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -668.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -665.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -662.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -659.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -656.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -653.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -650.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -647.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -644.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "pedestrian-path-panel",
    "center": [
     -641.5,
     -0.2025,
     11.1
    ],
    "size": [
     2.95,
     0.045,
     1.2
    ],
    "color": 12367268
   },
   {
    "role": "landscape-planter",
    "center": [
     -682.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -682.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -675.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -675.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -668.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -668.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -661.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -661.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -654.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -654.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -647.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -647.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   },
   {
    "role": "landscape-planter",
    "center": [
     -640.5,
     -0.115,
     32.8
    ],
    "size": [
     1.15,
     0.22,
     1.15
    ],
    "color": 6707782
   },
   {
    "role": "low-shrub",
    "center": [
     -640.5,
     0.05,
     32.8
    ],
    "size": [
     0.92,
     0.55,
     0.92
    ],
    "color": 5268285
   }
  ],
  "activation": "candidate-only; requires live terrain, route, protected parcel and duplicate-surface clearance"
 }
];
function rounded(n){return Math.round(n*10000)/10000;}
export function boxMesh(part,frame=null){
 const [a,b,c]=part.center,[w,h,d]=part.size;const pos=[],indices=[];
 const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
 for(const [sx,sy,sz] of corners){const u=a+sx*w/2,y=b+sy*h/2,n=c+sz*d/2;if(frame)pos.push(frame.origin[0]+frame.tangent[0]*u+frame.outward[0]*n,y,frame.origin[1]+frame.tangent[1]*u+frame.outward[1]*n);else pos.push(u,y,n);}
 const idx=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
 const mirrored=frame&&(frame.tangent[0]*frame.outward[1]-frame.tangent[1]*frame.outward[0])<0;
 for(let i=0;i<idx.length;i+=3)indices.push(idx[i],idx[i+(mirrored?2:1)],idx[i+(mirrored?1:2)]);
 return {positions:pos.map(rounded),indices};
}
// Consumer must construct flat normals per face (expand indexed faces or assign appropriate normals), group by material, and respect glass opacity/night emissive fields.
