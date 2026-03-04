const N = 50_000

export function createGalaxyPositions(): { positions: Float32Array; velocities: Float32Array; phases: Float32Array; baseRadii: Float32Array } {
  const positions = new Float32Array(N * 3)
  const velocities = new Float32Array(N * 3)
  const phases = new Float32Array(N)
  const baseRadii = new Float32Array(N)

  for (let i = 0; i < N; i++) {
    const arm = Math.floor(Math.random() * 3)
    const t = Math.random()
    const angle = t * Math.PI * 6 + (arm * Math.PI * 2 / 3)
    const radius = 1 + t * 14 + (Math.random() - 0.5) * 2

    positions[i * 3] = Math.cos(angle) * radius
    positions[i * 3 + 1] = (Math.random() - 0.5) * 0.8
    positions[i * 3 + 2] = Math.sin(angle) * radius

    // Orbital velocity (tangential)
    velocities[i * 3] = -Math.sin(angle) * 0.001
    velocities[i * 3 + 1] = 0
    velocities[i * 3 + 2] = Math.cos(angle) * 0.001

    phases[i] = Math.random() * Math.PI * 2
    baseRadii[i] = radius
  }

  return { positions, velocities, phases, baseRadii }
}

export { N as PARTICLE_COUNT }
