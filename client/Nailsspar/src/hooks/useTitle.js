import { useEffect } from 'react'

// Sets the browser tab title for a page. Call it once at the top of each page.
export const useTitle = (title) => {
  useEffect(() => {
    document.title = title
  }, [title])
}