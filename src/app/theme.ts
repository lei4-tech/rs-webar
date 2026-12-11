// The prototype's look (Fence AR App Prototype): warm grey ground, near-black ink, a lime accent on the dark button.
import type { ThemeConfig } from 'antd'

export const kInk = '#121614'
export const kMuted = '#5A625E'
export const kGround = '#ECEBE5'
export const kTile = '#F6F5F0'
export const kLine = '#DAD7CD'
export const kAccent = '#C6F36B'

export const theme: ThemeConfig = {
  token: {
    colorPrimary: kInk,
    colorText: kInk,
    colorTextSecondary: kMuted,
    colorBgLayout: kGround,
    colorBorder: kLine,
    borderRadius: 14,
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    controlHeightLG: 56,
    fontSizeLG: 16,
  },
  components: {
    Button: { primaryShadow: 'none', defaultShadow: 'none', fontWeight: 600 },
  },
}
