// PROTOTYPE - NOT FOR PRODUCTION
// Question: Đặt tường, sàn, mái và đồ nội thất vào nhà có đã tay không, khi vừa phải lo thời gian vừa phải lo ngân sách?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from ?seed= in the address; a check (?manual=1) uses this one, a player gets a new seed each game
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // Prices of one piece. One unit of money anywhere in this file is 10.000 đồng (DONG in wallet.js)
  cost_floor:     { value: 40,  min: 0, max: 500, step: 5 },
  cost_wall:      { value: 100, min: 0, max: 500, step: 5 },
  cost_door:      { value: 150, min: 0, max: 600, step: 5 },
  cost_window:    { value: 120, min: 0, max: 600, step: 5 },
  cost_bigwindow: { value: 300, min: 0, max: 900, step: 5 },
  cost_bed:       { value: 300, min: 0, max: 900, step: 5 },
  cost_sofa:      { value: 250, min: 0, max: 900, step: 5 },
  cost_table:     { value: 150, min: 0, max: 900, step: 5 },
  cost_plant:     { value: 50,  min: 0, max: 500, step: 5 },
  cost_lamp:      { value: 80,  min: 0, max: 500, step: 5 },
  cost_paint:     { value: 20,  min: 0, max: 200, step: 5 },   // one painted wall face
  cost_stairs:    { value: 400, min: 0, max: 1500, step: 10 },  // the stairs to the second floor
  cost_tv:        { value: 350, min: 0, max: 1500, step: 10 },
  cost_wardrobe:  { value: 220, min: 0, max: 1500, step: 10 },
  cost_bookshelf: { value: 180, min: 0, max: 1500, step: 10 },
  cost_fridge:    { value: 400, min: 0, max: 1500, step: 10 },
  cost_rug:       { value: 60,  min: 0, max: 500, step: 5 },
  cost_chair:     { value: 60,  min: 0, max: 500, step: 5 },
  cost_stove:     { value: 450, min: 0, max: 1500, step: 10 },
  cost_sink:      { value: 400, min: 0, max: 1500, step: 10 },
  cost_counter:   { value: 120, min: 0, max: 800, step: 5 },
  cost_tub:       { value: 500, min: 0, max: 1500, step: 10 },
  cost_toilet:    { value: 200, min: 0, max: 1000, step: 10 },
  cost_basin:     { value: 220, min: 0, max: 1000, step: 10 },

  // The jobs: the client's building budget, and the time in seconds
  budget1: { value: 5000, min: 1000, max: 12000, step: 100 },
  budget2: { value: 4300, min: 1000, max: 12000, step: 100 },
  budget3: { value: 4700, min: 1000, max: 12000, step: 100 },
  time1:   { value: 300, min: 30, max: 900, step: 10 },
  time2:   { value: 330, min: 30, max: 900, step: 10 },
  time3:   { value: 370, min: 30, max: 900, step: 10 },
  budget4: { value: 8700, min: 1000, max: 20000, step: 100 },
  time4:   { value: 480, min: 30, max: 1200, step: 10 },
  budget5: { value: 3400, min: 1000, max: 60000, step: 100 },
  time5:   { value: 240, min: 30, max: 3600, step: 10 },
  budget6: { value: 9700, min: 1000, max: 60000, step: 100 },
  time6:   { value: 560, min: 30, max: 3600, step: 10 },
  budget7: { value: 18000, min: 1000, max: 60000, step: 100 },
  time7:   { value: 1000, min: 30, max: 3600, step: 10 },
  budget8: { value: 20000, min: 1000, max: 60000, step: 100 },
  time8:   { value: 1100, min: 30, max: 3600, step: 10 },
  budget9: { value: 23000, min: 1000, max: 60000, step: 100 },
  time9:   { value: 1200, min: 30, max: 3600, step: 10 },

  // The player's own money (wallet.js): the wage of each job, the good name it asks for, and the deposit of the large ones
  fee1: { value: 200, min: 0, max: 20000, step: 5 },
  rep1: { value: 0, min: 0, max: 100, step: 1 },
  fee2: { value: 300, min: 0, max: 20000, step: 5 },
  rep2: { value: 1, min: 0, max: 100, step: 1 },
  fee3: { value: 500, min: 0, max: 20000, step: 5 },
  rep3: { value: 4, min: 0, max: 100, step: 1 },
  fee4: { value: 700, min: 0, max: 20000, step: 5 },
  rep4: { value: 6, min: 0, max: 100, step: 1 },
  fee5: { value: 150, min: 0, max: 20000, step: 5 },
  rep5: { value: 1, min: 0, max: 100, step: 1 },
  fee6: { value: 800, min: 0, max: 20000, step: 5 },
  rep6: { value: 8, min: 0, max: 100, step: 1 },
  fee7: { value: 2500, min: 0, max: 20000, step: 5 },
  rep7: { value: 11, min: 0, max: 100, step: 1 },
  deposit7: { value: 1500, min: 0, max: 20000, step: 5 },
  fee8: { value: 3600, min: 0, max: 20000, step: 5 },
  rep8: { value: 14, min: 0, max: 100, step: 1 },
  deposit8: { value: 2500, min: 0, max: 20000, step: 5 },
  fee9: { value: 5000, min: 0, max: 20000, step: 5 },
  rep9: { value: 17, min: 0, max: 100, step: 1 },
  deposit9: { value: 3500, min: 0, max: 20000, step: 5 },
  pay_star:  { value: 0.25, min: 0, max: 1, step: 0.05 },  // of the wage, for each star after the first
  pay_early: { value: 0.3,  min: 0, max: 1, step: 0.05 },  // of the wage, times the share of the clock that is left (two stars or more)
  pay_again: { value: 0.4,  min: 0, max: 1, step: 0.05 },  // share of the wage when a job is done over
  guest_pay: { value: 0.07, min: 0, max: 1, step: 0.01 },  // wage of a passing client, over the cost of a plain house for them
  hire_plain: { value: 0.18, min: 0, max: 1, step: 0.01 }, // a plain hand for one job, over its wage
  hire_good:  { value: 0.35, min: 0, max: 1, step: 0.01 }, // a skilled one
  home_plain: { value: 4,    min: 0, max: 50, step: 1 },   // at your own house: for each board and piece the drawing still asks for
  home_good:  { value: 7,    min: 0, max: 50, step: 1 },
  land1: { value: 1000, min: 0, max: 20000, step: 50 },    // your own plot, small, middle and large
  land2: { value: 2500, min: 0, max: 20000, step: 50 },
  land3: { value: 5000, min: 0, max: 20000, step: 50 },
  deposit_lost: { value: 0.5, min: 0, max: 1, step: 0.05 }, // share of the deposit gone when a large job fails or is dropped

  // Building by hand
  carry: { value: 10, min: 2, max: 24, step: 1 }, // boards or floor tiles one trip brings

  plain_carry: { value: 4, min: 1, max: 12, step: 1 },    good_carry: { value: 8, min: 1, max: 16, step: 1 },      // boards a hired carrier takes at once
  plain_pace: { value: 1.7, min: 0.5, max: 5, step: 0.1 }, good_pace: { value: 2.8, min: 0.5, max: 6, step: 0.1 },  // tiles a hired hand walks per second
  plain_blow: { value: 0.75, min: 0.2, max: 2, step: 0.05 }, good_blow: { value: 0.4, min: 0.1, max: 2, step: 0.05 }, // seconds between a hired hammerer's blows

  // The client's call: one extra wish in each order
  wish_at:    { value: 50,  min: 10, max: 100, step: 5 },   // percent of the drawing built when the client calls
  wish_time:  { value: 70,  min: 10, max: 180, step: 5 },   // seconds to do it
  wish_bonus: { value: 200, min: 0,  max: 1000, step: 10 }, // on top of the price of the piece

  // Passing clients (the endless mode)
  guest_slack: { value: 1.35, min: 1.1, max: 2, step: 0.05 }, // budget over the cost of a plain house that would do; shrinks 0.02 per client, down to 1.15
  guest_time:  { value: 1,    min: 0.4, max: 3, step: 0.05 }, // stretches or shortens their clock

  // What counts as a room, and how the client grades
  room_min_tiles:    { value: 6,    min: 2,   max: 20, step: 1 },     // enclosed tiles a room needs at least
  room_floor_cover:  { value: 0.7,  min: 0.3, max: 1,  step: 0.05 },  // share of the room's tiles that need a floor
  pass_ratio:        { value: 0.5,  min: 0.1, max: 1,  step: 0.05 },  // share of the request met for one star
  star3_left:        { value: 0.08, min: 0,   max: 0.5, step: 0.01 }, // share of the budget left for the third star
  stars_goal:        { value: 8,    min: 1,   max: 12, step: 1 },     // stars that make a session complete

  // Look and feel
  zoom:         { value: 0.9, min: 0.45, max: 1.6, step: 0.05 },        // start zoom of the camera
  wall_h_low:   { value: 30, min: 14,  max: 60,  step: 1 },           // wall height while building (px)
  wall_h_full:  { value: 54, min: 30,  max: 90,  step: 1 },           // wall height in the finished view (px)
  lift_speed:   { value: 5,  min: 1,   max: 12,  step: 0.5 },         // how fast the roof comes down (per second)
  glow_delay:   { value: 0.3, min: 0.05, max: 1, step: 0.05 },        // seconds between one window lighting and the next
  hold_delay:   { value: 0.25, min: 0.05, max: 1, step: 0.05 },       // key hold before the cursor repeats (s)
  hold_rate:    { value: 0.07, min: 0.02, max: 0.3, step: 0.01 },     // seconds between repeated cursor steps
  low_time:     { value: 30, min: 5, max: 120, step: 5 },             // the clock turns red under this many seconds
  plan_match:   { value: 70, min: 30, max: 100, step: 5 },            // percent of the client drawing the house must match
  walk_speed:   { value: 3.5, min: 1, max: 8, step: 0.5 },            // the visitor's pace inside the house (tiles per second)
};
