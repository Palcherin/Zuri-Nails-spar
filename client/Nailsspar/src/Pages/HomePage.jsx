import Hero from '../Components/hero/Herosection'
import InspoPreview from '../Components/inspo/inspoReviiew'
import { useTitle } from '../hooks/useTitle'
import Review from './Reviews'

// The home page is just the landing view. Services, gallery, team and
// booking each have their own page (see PAGES in App.jsx).
// Later you can add short previews here, e.g. a few featured services,
// each linking to its full page.
export const HomePage = () => {
  useTitle('Lumière Nail Spa | Nails, lashes, makeup and brows in Nairobi')

  return<>
  <Hero />
  <InspoPreview/>
  <Review/>
  </> 
}

export default HomePage