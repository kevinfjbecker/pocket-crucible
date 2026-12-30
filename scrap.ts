import { runGenerator, validatePack, type Pack } from "./src/index.ts";
import fs from 'node:fs';

///////////////////////////////////////////////////////////////////////////////

// const cyclePack: Pack = {
//     tables: [{ id: "t", type: "d2", entries: ["a", "b"] }],
//     generators: [
//         {
//             id: "cyclic",
//             nodes: [
//                 { id: "alpha", table: "t", input: { prev: "{beta}" } },
//                 { id: "beta", table: "t", input: { prev: "{alpha}" } }
//             ],
//             output: "{alpha}"
//         }
//     ]
// };

// const result = validatePack(cyclePack);

// console.log(result)

///////////////////////////////////////////////////////////////////////////////

// const weatherEntries = [
//     "2: Blizzard",
//     "3: Sleet",
//     "4: Heavy rain",
//     "5: Rain",
//     "6: Drizzle",
//     "7: Overcast",
//     "8: Partly cloudy",
//     "9: Clear",
//     "10: Sunny",
//     "11: Heatwave",
//     "12: Solar flare"
// ];

// const pack: Pack = {
//     tables: [{ id: "weather", type: "2d6", entries: weatherEntries }],
//     generators: [
//         {
//             id: "forecast",
//             nodes: [{ id: "sky", table: "weather" }],
//             output: "{sky}"
//         }
//     ]
// };

// const first = runGenerator(pack, "forecast", {});
// const second = runGenerator(pack, "forecast", {});

// console.log(first)
// console.log(second)


///////////////////////////////////////////////////////////////////////////////

// const pack: Pack = {
//     tables: [
//         {
//             id: "heritages",
//             type: "d4",
//             entries: [
//                 { heritage: "Elf", title: null },
//                 { heritage: "Dwarf", title: "Stoneborn" },
//                 { heritage: "Halfling", title: null },
//                 { heritage: "Human", title: "Wanderer" }
//             ]
//         },
//         {
//             id: "adjectives",
//             type: "d4",
//             entries: ["Bold", "Quiet", "Clever", "Weary"]
//         },
//         {
//             id: "roles",
//             type: "d4",
//             entries: ["Scout", "Smith", "Archivist", "Courier"]
//         }
//     ],
//     generators: [
//         {
//             id: "npc-out-of-order",
//             nodes: [
//                 { id: "role", table: "roles", input: { adj: "{adj}", heritage: "{npc.heritage}" } },
//                 {
//                     id: "adj",
//                     table: "adjectives",
//                     input: { heritage: "{npc.heritage}", tier: "{input.tier ?? \"common\"}" }
//                 },
//                 { id: "npc", table: "heritages" }
//             ],
//             output: {
//                 heritage: "{npc.heritage}",
//                 summary: "{adj} {role}",
//                 tier: "{input.tier ?? \"common\"}",
//                 title: "{npc.title ?? input.defaultTitle ?? \"Unknown\"}"
//             }
//         },
//         {
//             id: "npc-in-order",
//             nodes: [
//                 { id: "npc", table: "heritages" },
//                 {
//                     id: "adj",
//                     table: "adjectives",
//                     input: { heritage: "{npc.heritage}", tier: "{input.tier ?? \"common\"}" }
//                 },
//                 { id: "role", table: "roles", input: { adj: "{adj}", heritage: "{npc.heritage}" } }
//             ],
//             output: {
//                 heritage: "{npc.heritage}",
//                 summary: "{adj} {role}",
//                 tier: "{input.tier ?? \"common\"}",
//                 title: "{npc.title ?? input.defaultTitle ?? \"Unknown\"}"
//             }
//         }
//     ]
// };

const pack: Pack = JSON.parse(fs.readFileSync('./scrap.json'))

const outOfOrder = runGenerator(
    pack,
    "npc-out-of-order",
    { defaultTitle: "Drifter" },
    { seed: "dag-12" }
);
const inOrder = runGenerator(
    pack,
    "npc-in-order",
    { defaultTitle: "Drifter" },
    { seed: "dag-12" }
);

// console.log(outOfOrder)
// console.log(inOrder)

console.log(JSON.stringify(pack, null, 4))

///////////////////////////////////////////////////////////////////////////////
