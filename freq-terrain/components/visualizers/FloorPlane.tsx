'use client'

export default function FloorPlane() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[80, 80]} />
      <meshBasicMaterial color="#050510" />
    </mesh>
  )
}
