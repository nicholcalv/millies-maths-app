import { useEffect, useState } from 'react'
import { useFestive } from './ui/festive'
import { FactDash } from './games/FactDash'
import { TimesTables } from './games/TimesTables'
import { BuddyRun } from './games/BuddyRun'
import { Home, type Route } from './screens/Home'
import { Onboarding } from './screens/Onboarding'
import { Parent } from './screens/Parent'
import { Placement } from './screens/Placement'
import { Session } from './screens/Session'
import { useData } from './state/store'

export default function App() {
  const data = useData()
  const festive = useFestive()
  useEffect(() => {
    document.body.classList.toggle('xmas', festive)
  }, [festive])
  const [route, setRoute] = useState<Route | 'home'>('home')
  const [island, setIsland] = useState<string | undefined>()
  const home = () => setRoute('home')
  const go = (r: Route, isl?: string) => {
    setIsland(isl)
    setRoute(r)
  }

  if (!data.profile) return <Onboarding />

  switch (route) {
    case 'mission1':
      return <Placement key="m1" mission={1} onExit={home} />
    case 'mission2':
      return <Placement key="m2" mission={2} onExit={home} />
    case 'session':
      return <Session key={island ?? 'all'} island={island} onExit={home} />
    case 'factdash':
      return <FactDash onExit={home} />
    case 'runner':
      return <BuddyRun onExit={home} />
    case 'tables':
      return <TimesTables onExit={home} />
    case 'parent':
      return <Parent onExit={home} />
    default:
      return <Home go={go} />
  }
}
