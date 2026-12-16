CREATE TABLE trust_rounds (
  rule TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  hint TEXT NOT NULL,
  heli INTEGER NOT NULL,
  car INTEGER NOT NULL,
  van INTEGER NOT NULL
);

-- Payout per passenger in thousands, before bonuses.
INSERT INTO trust_rounds VALUES
 ('normal','The getaway','Make a deal. You can always change your mind.',10,6,3),
 ('snitch','Snitch','Report a ride when you pick. Earn $4k if it ends up overcrowded.',9,5,3),
 ('jackpot','Jackpot','One ride pays triple. The bonus is already on the board.',8,5,3),
 ('pairs','Best friends','Only rides with exactly two people pay out. Find a partner!',9,7,5),
 ('switch','Last second','After the first pick, see the headcounts and pick again. Do nothing to stay.',12,6,4),
 ('raid','Police raid','One ride is blocked. Good luck squeezing in.',11,7,4),
 ('quiet','Radio silence','No talking this round. Pick in secret.',10,7,3),
 ('leader','Most wanted','Ride with a leader for double cash. Leaders get their usual share.',9,6,3),
 ('risk','All in','Overcrowd a ride and lose $4k. Your balance stops at zero.',14,8,5);
