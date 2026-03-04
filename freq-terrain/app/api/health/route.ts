import { NextResponse } from 'next/server'
import { version } from '../../../package.json'

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    uptime: Math.floor(process.uptime()),
    version,
  })
}
