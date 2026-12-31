import { equipment } from './missions.js'

function pipeFixture(index, active, scene) {
  if (index === 0) {
    return `<span class="fixture faucet" data-active="${active}" aria-hidden="true">
      <i class="faucet-neck"></i><i class="faucet-knob"></i><i class="faucet-basin"></i><b class="faucet-stream"></b>
    </span>`
  }
  return `<span class="fixture access-hatch" data-active="${active}" data-side="${scene.side}" data-obstructed="${scene.anomaly}" aria-hidden="true">
    <span class="hatch-frame"><i class="hatch-leaf"><b></b></i><i class="hatch-stop"></i></span>
  </span>`
}

function gaugeFixture(index, active, measured, scenario) {
  const value = scenario.readings[index]
  const label = scenario.channels[index]
  return `<span class="fixture reading-screen" data-measuring="${active && !measured}" aria-hidden="true">
    <span class="reading-channel" data-over="${measured && value > 2}"><span>${label}</span>
      <strong>${measured ? value : '—'}</strong>
      <span class="reading-bar">${Array.from({ length: 5 }, (_, i) => `<i data-on="${measured && i < value}"></i>`).join('')}</span></span>
  </span>`
}

function noiseFixture(index, active, measured, readings) {
  if (index === 0) {
    return `<span class="fixture room-fan" data-running="${active}" aria-hidden="true">
      <span class="fan-icon"><i></i><i></i><i></i></span><span class="trial-air"><i></i><i></i><i></i></span>
    </span>`
  }
  return `<span class="fixture reading-screen" data-measuring="${active && !measured}" aria-hidden="true">
    ${['소음', '진동'].map((label, index) => {
      const value = readings[index]
      return `<span class="reading-channel" data-over="${measured && value > 2}"><span>${label}</span>
        <strong>${measured ? value : '—'}</strong>
        <span class="reading-bar">${Array.from({ length: 5 }, (_, i) => `<i data-on="${measured && i < value}"></i>`).join('')}</span></span>`
    }).join('')}
  </span>`
}

function electricFixture(index, active, device, anomaly) {
  const isLamp = device === 'lamp'
  if (index === 0) {
    return `<span class="fixture electric-input" data-active="${active}" data-device="${device}" aria-hidden="true">
      <i class="fixture-switch"></i><b>${equipment[device].input}</b>
    </span>`
  }
  const labels = equipment[device].pilots
  return `<span class="fixture device-display" data-device="${device}" aria-hidden="true">
    ${labels.map((label, index) => `<span class="pilot" data-lit="${active && index === Number(anomaly)}"><i></i><b>${label}</b></span>`).join('')}
  </span>`
}

export function instrumentMarkup(run, scenario, index, states) {
  const active = states[index] !== 'idle'
  if (run.theme === 'hull' || run.theme === 'general') return gaugeFixture(index, active, states[index] === 'logged', scenario)
  if (run.theme === 'pipe') return pipeFixture(index, active, { side: run.design.side, anomaly: scenario.anomaly })
  if (run.theme === 'noise') return noiseFixture(index, active, states[index] === 'logged', scenario.readings)
  return electricFixture(index, index === 0 ? active : states[0] !== 'idle', run.device, scenario.anomaly)
}
