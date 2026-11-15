import { useIsMobile } from '@/hooks/use-mobile'
import { NavbarContactInfo } from '../../Nav-bar/navbarContactInfo'

export function profileShell() {
  const isMobile = useIsMobile()

  return (
    <>
      <NavbarContactInfo 
      isMobile={isMobile}
      />
    </>
  )
}
