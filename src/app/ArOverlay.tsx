// What lies over the camera view in WebXR (the session's DOM overlay): Exit, the fence's name, a line on what to do
// next, and Move once it is placed. The runs and their colors (with Done) come up only from the brush badge a tap on the
// fence brings up in the scene. Anything marked data-xr-ui takes its own taps; a tap anywhere else is a tap on the camera view.

import { Button, Flex } from 'antd'
import { CloseOutlined, DragOutlined } from '@ant-design/icons'
import type { ChoiceSet, Selections } from '../model_usdz.ts'
import type { XrPhase } from '../viewer/xr_session.ts'
import { FencePanel, type Target } from './FencePanel.tsx'

const kHints: Record<Exclude<XrPhase, 'starting'>, string> = {
  seeking: 'Move your phone slowly over the ground until the ring appears',
  aiming: 'Tap the glowing ring to place your fence there',
  placed: 'Drag to slide it · two fingers to turn it · tap it to move or paint it',
}

interface Props {
  phase: XrPhase | null
  title: string
  sets: ChoiceSet[]
  selections: Selections
  target: Target
  /** Whether the colors are up. */
  paintOpen: boolean
  onTarget(target: Target): void
  onColor(option: string): void
  onCustom(hex: string): void
  onExit(): void
  onMove(): void
  /** Puts the colors away. */
  onClose(): void
}

export function ArOverlay(props: Props) {
  const { phase } = props
  if (!phase || phase === 'starting') return null
  const placed = phase === 'placed'
  return (
    <div className="ar-ui">
      <Flex justify="space-between" align="center" className="ar-top">
        <Button data-xr-ui icon={<CloseOutlined />} shape="round" className="ar-pill" onClick={props.onExit}>
          Exit
        </Button>
        <span className="ar-pill ar-title">{props.title}</span>
        {placed ? (
          <Button data-xr-ui icon={<DragOutlined />} shape="round" className="ar-pill" onClick={props.onMove}>
            Move
          </Button>
        ) : (
          <span style={{ width: 72 }} />
        )}
      </Flex>
      <Flex vertical gap={12} className="ar-bottom">
        <span className="ar-hint">{kHints[phase]}</span>
        {placed && props.paintOpen && (
          <div data-xr-ui className="ar-sheet">
            <FencePanel
              layout="sheet"
              sets={props.sets}
              selections={props.selections}
              target={props.target}
              onTarget={props.onTarget}
              onColor={props.onColor}
              onCustom={props.onCustom}
            />
            <Button data-xr-ui type="primary" size="large" block onClick={props.onClose} style={{ marginTop: 14 }}>
              Done
            </Button>
          </div>
        )}
      </Flex>
    </div>
  )
}
