// Three ways to wherever you are going. The quiet way keeps to felt and soft ground, the quick way does
// not care who it wakes, and the third goes over the top on the back of her hand. This file keeps all
// three up to date as you go, remembers which kind you like, and has each of them priced.

/** The ways, in the order of the keys 1, 2 and 3. */
export const WAYS = ['quiet', 'quick', 'ride'];
const LOST = 34;

/** `planner` finds ways over the land, `rideTo(x, z, goal)` the one by her hand, and `priceOf` says what a way will cost. */
export function createThreeWays({ trail, planner, rideTo, priceOf }) {
  const { evenly, planRoute, steepestClimb } = planner;
  const nav = {
    /** { x, z, name } or null. */
    goal: null,
    quiet: null,
    quick: null,
    ride: null,
    /** The kind of way you like. */
    prefer: 'quiet',
    /** Metres left along the chosen way. */
    left: 0,
    straight: 0,
    calm: 0,
  };
  nav.chosen = () => nav[nav.prefer] ?? nav.quiet;
  const lay = () => {
    for (const way of WAYS) if (nav[way]) nav[way].price = priceOf(nav[way]);
    trail.show(nav.goal ? nav : {}, nav.goal ? nav.chosen() : null);
  };

  /** Something has changed what the ways will cost, though not where they run. */
  nav.reprice = lay;

  /** A quick way that saves nothing is not a second way, and nor is a ride that saves nothing a third. */
  const quickly = (x, z, least) => {
    const route = planRoute(x, z, nav.goal.x, nav.goal.z, true);
    return route && route.length < least * 0.95 ? route : null;
  };
  const riding = (x, z, least) => {
    const route = rideTo(x, z, nav.goal);
    return route && route.length < least * 0.92 ? route : null;
  };

  nav.plan = (x, z) => {
    const { goal } = nav;
    if (!goal) return;
    if (goal.straight) {
      // Hauling something: there is only the one way, and it is straight ahead.
      const points = evenly([[x, z], [goal.x, goal.z]], 4);
      nav.quiet = { points, length: points[points.length - 1].at, loud: 0, quick: false };
      nav.quick = null;
      nav.ride = null;
    } else {
      nav.quiet = planRoute(x, z, goal.x, goal.z, false);
      nav.quick = nav.quiet && quickly(x, z, nav.quiet.length);
      nav.ride = nav.quiet && riding(x, z, (nav.quick ?? nav.quiet).length);
    }
    lay();
    nav.calm = 1.5;
  };

  /** The ways not taken keep changing as you go: measure one of them again from here, turn by turn. */
  let turn = 0;
  function lookAgain(x, z) {
    const chosen = nav.chosen();
    const others = WAYS.filter((way) => nav[way] !== chosen || !nav[way]);
    const way = others[turn % others.length];
    turn += 1;
    if (way === 'quiet') {
      const quiet = planRoute(x, z, nav.goal.x, nav.goal.z, false);
      if (quiet && quiet.length * 0.95 > nav.left) nav.quiet = quiet;
    } else if (way === 'quick') nav.quick = quickly(x, z, chosen === nav.quiet ? nav.left : nav.quiet.length);
    else nav.ride = riding(x, z, nav.left);
    lay();
  }
  /** Slipped off the line, and now it runs up a bank from here? Near is not the same as on it. */
  function bankAhead(x, z) {
    const { points } = nav.chosen();
    const togo = nav.left - (nav.chosen().ride ? nav.chosen().length - nav.chosen().first : 0);
    const next = points.find((p) => p.at >= points[points.length - 1].at - togo + 10);
    return Boolean(next) && steepestClimb(x, z, next.x, next.z) > 1.5;
  }
  let sinceLook = 0;

  /** Point at a new goal; the same goal again costs nothing. */
  nav.setGoal = (goal, x, z) => {
    const same = goal && nav.goal && Math.hypot(goal.x - nav.goal.x, goal.z - nav.goal.z) < 3;
    nav.goal = goal;
    if (same) return;
    for (const way of WAYS) nav[way] = null;
    if (goal) nav.plan(x, z);
    else lay();
  };

  /** Take the lights out of the world until the next goal is set: used behind the title. */
  nav.hide = () => {
    nav.goal = null;
    lay();
  };

  /** The next kind of way there is, after the one you are on. */
  nav.next = () => {
    const there = WAYS.filter((way) => nav[way]);
    return there[(there.indexOf(WAYS.find((way) => nav[way] === nav.chosen())) + 1) % there.length] ?? 'quiet';
  };

  /** Follow another kind of way: 'quiet', 'quick' or 'ride'. */
  nav.choose = (way) => {
    nav.prefer = way;
    lay();
  };

  nav.step = (dt, time, x, z, settled) => {
    nav.calm -= dt;
    if (!nav.goal) return;
    nav.straight = Math.hypot(nav.goal.x - x, nav.goal.z - z);
    const progress = trail.step(time, x, z);
    const chosen = nav.chosen();
    nav.left = progress ? progress.left + (chosen.ride ? chosen.length - chosen.first : 0) : nav.straight;
    if (settled && nav.calm < 0 && progress && progress.off > LOST) nav.plan(x, z);
    sinceLook += dt;
    if (sinceLook > 2 && settled && progress && !nav.goal.straight) {
      sinceLook = 0;
      if (bankAhead(x, z)) nav.plan(x, z);
      else lookAgain(x, z);
    }
  };
  return nav;
}
