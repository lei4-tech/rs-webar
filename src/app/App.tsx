// The app: the theme, and the page the address names (see router.ts). A fence's page is keyed by its model, so
// opening another fence starts a fresh stage.

import { App as AntApp, ConfigProvider } from 'antd'
import { FencePage } from './FencePage.tsx'
import { Home } from './Home.tsx'
import { LinkEntry } from './LinkEntry.tsx'
import { useRoute } from './router.ts'
import { Samples } from './Samples.tsx'
import { Scan } from './Scan.tsx'
import { theme } from './theme.ts'
import { Thumb } from './Thumb.tsx'

export function App() {
  return (
    <ConfigProvider theme={theme}>
      <AntApp>
        <Page />
      </AntApp>
    </ConfigProvider>
  )
}

function Page() {
  const route = useRoute()
  switch (route.page) {
    case 'home':
      return <Home />
    case 'samples':
      return <Samples />
    case 'scan':
      return <Scan />
    case 'link':
      return <LinkEntry />
    case 'fence':
      return <FencePage key={route.src} src={route.src} color={route.color} />
    case 'thumb':
      return <Thumb key={`${route.src}|${route.color}`} src={route.src} color={route.color} />
  }
}
