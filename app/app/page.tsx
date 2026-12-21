import MobileHome from '../components/MobileHome'
import { getMobileHomeContent } from '../../lib/public/mobile-home'
export default async function AppHomePage() {
  return <MobileHome content={await getMobileHomeContent()} />
}
