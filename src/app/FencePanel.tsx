// The fence's runs and their colors, as the prototype lays them out: on a phone a row of chips over a grid of
// swatches (the sheet under the 3D view); on a tablet or desktop a list of runs, each with its color, over the same
// grid (the side panel). "All runs" paints every run at once.

import { Button, Flex, Typography } from 'antd'
import { useState } from 'react'
import type { ChoiceSet, Selections } from '../model_usdz.ts'
import { ColorWheel } from './ColorWheel.tsx'
import { kInk, kLine, kMuted, kTile } from './theme.ts'
import { Icon } from './ui.tsx'

export type Target = 'all' | string

interface Props {
  sets: ChoiceSet[]
  selections: Selections
  target: Target
  onTarget(target: Target): void
  onColor(option: string): void
  /** A color of the user's own, sRGB "#rrggbb". */
  onCustom(hex: string): void
  layout: 'sheet' | 'aside'
}

/** A selection that is a color of the user's own rather than one of the set's options. */
export function isCustom(selection: string | undefined): selection is string {
  return !!selection && selection.startsWith('#')
}

export function runLabelOf(set: ChoiceSet): string {
  return set.label.replace(/[ _]color$/i, '') || set.label
}

/** The sets `target` stands for. */
export function setsOf(sets: ChoiceSet[], target: Target): ChoiceSet[] {
  return target === 'all' ? sets : sets.filter((set) => set.name === target)
}

export function FencePanel({ sets, selections, target, onTarget, onColor, onCustom, layout }: Props) {
  const targets = setsOf(sets, target)
  const first = targets[0]
  // The colors on offer: the first set's, which every run of a fence shares in practice.
  const options = first?.options ?? []
  const chosen = new Set(targets.map((set) => selections[set.name]))
  const current = chosen.size === 1 ? [...chosen][0] : null
  const many = sets.length > 1
  const targetLabel = !many ? null : target === 'all' ? 'all runs' : runLabelOf(first)
  const [wheel, setWheel] = useState(false)
  const custom = isCustom(current ?? undefined) ? current : null
  const swatchOf = (name: string | null) => options.find((o) => o.name === name)?.swatch

  return (
    <Flex vertical gap={layout === 'aside' ? 20 : 16}>
      {many && layout === 'sheet' && (
        <Flex gap={8} wrap role="group" aria-label="Fence runs">
          <Chip label="All runs" on={target === 'all'} onClick={() => onTarget('all')} />
          {sets.map((set) => (
            <Chip key={set.name} label={runLabelOf(set)} on={target === set.name} onClick={() => onTarget(set.name)} />
          ))}
        </Flex>
      )}
      {many && layout === 'aside' && (
        <Flex vertical gap={6}>
          <Caption>Runs</Caption>
          <RunRow label="All runs" meta={`${sets.length} runs`} on={target === 'all'} onClick={() => onTarget('all')} />
          {sets.map((set) => {
            const selection = selections[set.name]
            const option = set.options.find((o) => o.name === selection)
            return (
              <RunRow
                key={set.name}
                label={runLabelOf(set)}
                meta={isCustom(selection) ? 'Custom' : option?.label ?? ''}
                swatch={isCustom(selection) ? selection : option?.swatch ?? undefined}
                on={target === set.name}
                onClick={() => onTarget(set.name)}
              />
            )
          })}
        </Flex>
      )}
      {options.length > 0 && (
        <Flex vertical gap={10}>
          {layout === 'aside' ? (
            <Caption>Color{targetLabel ? ` · ${targetLabel}` : ''}</Caption>
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>
              Color{targetLabel ? ' for ' : ''}
              {targetLabel && <b style={{ color: kInk }}>{targetLabel}</b>}
            </Typography.Text>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
            {options.map((option) => (
              <button
                key={option.name}
                type="button"
                className="swatch"
                aria-pressed={option.name === current}
                onClick={() => {
                  setWheel(false)
                  onColor(option.name)
                }}
              >
                <span className="dot" style={{ background: option.swatch ?? '#ccc' }} />
                {option.label}
              </button>
            ))}
            <button
              type="button"
              className="swatch custom"
              aria-pressed={!!custom}
              aria-expanded={wheel}
              onClick={() => setWheel(!wheel)}
            >
              <span className="dot palette" style={custom ? { background: custom } : undefined}>
                {!custom && <Icon name="palette" size={20} width={1.8} />}
              </span>
              Custom
            </button>
          </div>
          {wheel && (
            <ColorWheel value={custom ?? swatchOf(current) ?? '#7a8b6f'} onChange={onCustom} presets={kPopular} />
          )}
        </Flex>
      )}
    </Flex>
  )
}

const kPopular = ['#2B2B2B', '#5B4636', '#6B4A35', '#A0522D', '#C9A06B', '#D8C7A3', '#8E8C86', '#A7A9A6', '#2F5D3A', '#3B4A5A', '#F2F2EE', '#7A2E2A']

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick(): void }) {
  return (
    <Button shape="round" type={on ? 'primary' : 'default'} aria-pressed={on} onClick={onClick} style={{ height: 40 }}>
      {label}
    </Button>
  )
}

function RunRow(props: { label: string; meta: string; swatch?: string; on: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      className="run-row"
      aria-pressed={props.on}
      onClick={props.onClick}
      style={{ borderColor: props.on ? kInk : kLine, background: props.on ? kTile : '#fff' }}
    >
      {props.swatch && <span className="chip" style={{ background: props.swatch }} />}
      <span style={{ flexGrow: 1, textAlign: 'left', fontWeight: 600 }}>{props.label}</span>
      <span style={{ color: kMuted, fontSize: 13 }}>{props.meta}</span>
    </button>
  )
}

function Caption({ children }: { children: React.ReactNode }) {
  return <span className="caption">{children}</span>
}

export function Stats({ stats }: { stats: { label: string; value: string }[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))`, gap: 10 }}>
      {stats.map((stat) => (
        <div key={stat.label} className="stat">
          <span style={{ fontSize: 12, color: kMuted }}>{stat.label}</span>
          <span className="stat-value">{stat.value}</span>
        </div>
      ))}
    </div>
  )
}
