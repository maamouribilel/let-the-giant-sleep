// Keeps the two ways to wherever you are going: plans them when the goal changes, plans them again
// when you wander off, and remembers which of the two you like.
import { evenly, planRoute, steepestClimb } from './planner.js';
import { createTrail } from './trail.js';

const LOST = 34;

export function createNavigator(scene) {
  const trail = createTrail(scene);
  const nav = {
    /** { x, z, name } or null. */
    goal: null,
    quiet: null,
    quick: null,
    preferQuick: false,
    /** Metres left along the chosen way. */
    left: 0,
    straight: 0,
    calm: 0,
  };
  nav.chosen = () => (nav.preferQuick && nav.quick ? nav.quick : nav.quiet);

  nav.plan = (x, z) => {
    const { goal } = nav;
    if (!goal) return;
    if (goal.straight) {
      // Hauling something: there is only the one way, and it is straight ahead.
      const points = evenly([[x, z], [goal.x, goal.z]], 4);
      nav.quiet = { points, length: points[points.length - 1].at, loud: 0, quick: false };
      nav.quick = null;
      trail.show(nav.quiet);
      nav.calm = 1.5;
      return;
    }
    nav.quiet = planRoute(x, z, goal.x, goal.z, false);
    nav.quick = worthIt(planRoute(x, z, goal.x, goal.z, true));
    trail.show(nav.chosen());
    nav.calm = 1.5;
  };

  /** A quick way that saves nothing is not a second way. */
  function worthIt(route) {
    return route && nav.quiet && route.length < nav.quiet.length * 0.95 ? route : null;
  }

  /** The way not taken keeps changing as you go: measure it again from here now and then. */
  function lookAgain(x, z) {
    const onQuick = nav.chosen() === nav.quick;
    const rest = { ...nav.chosen(), length: nav.left };
    if (onQuick) {
      const quiet = planRoute(x, z, nav.goal.x, nav.goal.z, false);
      if (quiet && quiet.length * 0.95 > nav.left) nav.quiet = quiet;
      return;
    }
    const quick = planRoute(x, z, nav.goal.x, nav.goal.z, true);
    nav.quick = quick && quick.length < rest.length * 0.95 ? quick : null;
  }
  /** Slipped off the line, and now it runs up a bank from here? Near is not the same as on it. */
  function bankAhead(x, z) {
    const route = nav.chosen();
    const next = route && route.points.find((p) => p.at >= route.length - nav.left + 10);
    return Boolean(next) && steepestClimb(x, z, next.x, next.z) > 1.5;
  }
  let sinceLook = 0;

  /** Point at a new goal; the same goal again costs nothing. */
  nav.setGoal = (goal, x, z) => {
    const same = goal && nav.goal && Math.hypot(goal.x - nav.goal.x, goal.z - nav.goal.z) < 3;
    nav.goal = goal;
    if (same) return;
    nav.quiet = null;
    nav.quick = null;
    if (goal) nav.plan(x, z);
    else trail.show(null);
  };

  /** Take the lights out of the world until the next goal is set: used behind the title. */
  nav.hide = () => {
    nav.goal = null;
    trail.show(null);
  };

  nav.choose = (quick) => {
    nav.preferQuick = quick;
    trail.show(nav.goal ? nav.chosen() : null);
  };

  nav.step = (dt, time, x, z, settled) => {
    nav.calm -= dt;
    if (!nav.goal) return;
    nav.straight = Math.hypot(nav.goal.x - x, nav.goal.z - z);
    const progress = trail.step(time, x, z);
    nav.left = progress ? progress.left : nav.straight;
    if (settled && nav.calm < 0 && progress && progress.off > LOST) nav.plan(x, z);
    sinceLook += dt;
    if (sinceLook > 4 && settled && progress && !nav.goal.straight) {
      sinceLook = 0;
      if (bankAhead(x, z)) nav.plan(x, z);
      else lookAgain(x, z);
    }
  };
  return nav;
}
