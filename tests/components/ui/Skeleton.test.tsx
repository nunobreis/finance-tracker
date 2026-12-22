import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Skeleton, SkeletonCircle, SkeletonText } from '@/components/ui/Skeleton'

describe('Skeleton', () => {
  it('is hidden from screen readers and stops shimmering under reduced motion', () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4 w-24" />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('after:animate-shimmer')
    expect(html).toContain('motion-reduce:after:hidden')
  })

  it('takes one line-height for text and is round for circles', () => {
    expect(renderToStaticMarkup(<SkeletonText />)).toContain('h-[1lh]')
    expect(renderToStaticMarkup(<SkeletonCircle />)).toContain('rounded-full')
  })
})
