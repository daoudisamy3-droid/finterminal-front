import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { render, screen } from '@testing-library/react'

describe('outillage de test', () => {
  it('additionne', () => {
    expect(1 + 1).toBe(2)
  })

  it('rend un composant React dans jsdom', () => {
    render(createElement('div', null, 'FinTerminal'))
    expect(screen.getByText('FinTerminal')).toBeInTheDocument()
  })
})
