const LESSONS = {
  meteor: ['Intercept the meteor', 'This meteor starts at the top of the sky. Aim and use Space or Fire before it hits the school.', 2.9],
  radar: ['Read the storm radar', 'The forecast shows where the next threat will arrive. Follow its radar marker before it reaches the ground.', 2.8],
  patrol: ['Defend North Broad', 'Fly along Broad Street to the forecast district. Protect its buildings before returning to the school.', 2.7],
  fragments: ['Follow the fragments', 'A core can break into faster pieces. Aim ahead of the fragments and destroy them before they land.', 2.6],
  'rescue-arrival': ['Protect the Chinook', 'The Chinook is approaching Broad Street. Clear threats around its landing site.', 2.6],
  'rescue-landing': ['Escort the evacuation fleet', 'Protect each landing site while civilians board. Defend the helicopters as they take off together and escort them until they fly off-screen.', 2.8],
  supply: ['Intercept a power-up', 'Hit the glowing supply meteor to equip the power shown on the HUD.', 2.6],
  shield: ['Use the school shield', 'The shield can absorb impacts while it has energy. Use Call the Block when support reaches 100%.', 2.7],
  pursuer: ['Evade electrical attacks', 'Keep moving when the helicopter lines up an electrical beam. Dash out of its path.', 2.6],
  military: ['Watch for missiles', 'Military vehicles fire along Broad Street. Dodge or intercept their missiles while defending the block.', 2.8],
  finale: ['Destroy the orbital array', 'Rise to the satellites and intercept the glowing Mega Fire Breath supplies. Use the powered attack to destroy the array.', 3.2]
};

export const CAMPAIGN_LESSONS = Object.keys(LESSONS);

// These durations use the presentation clock. Gameplay time is suspended by the caller.
export function createCampaignOnboarding(onChange) {
  const seen = new Set();
  const history = [];
  let current = null;

  function finish(reason) {
    if (!current) return;
    history.push({id: current.id, subject: current.subject, reason, duration: current.elapsed});
    current.dispose?.();
    current = null;
    onChange(null);
  }

  return {
    get current() { return current; },
    unseen: id => !seen.has(id),
    start(id, scene) {
      if (current || seen.has(id)) return false;
      const [title, instruction, duration] = LESSONS[id];
      seen.add(id);
      current = {...scene, id, title, instruction, duration, elapsed: 0, animationTime: 0};
      onChange(current);
      return true;
    },
    step(dt) {
      if (!current) return;
      const step = Math.min(dt, current.duration - current.animationTime);
      current.elapsed += dt;
      current.animationTime += step;
      if (step > 0) current.advance?.(step);
      if (!current.persistent && current.animationTime >= current.duration) finish('completed');
    },
    continue: () => finish('continued'),
    skip: () => finish('skipped'),
    reset() {
      current?.dispose?.();
      current = null;
      seen.clear();
      history.length = 0;
      onChange(null);
    },
    history: () => history.slice()
  };
}
