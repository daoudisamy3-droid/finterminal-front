import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function LandingPage() {
  const navigate = useNavigate()
  const [ticker, setTicker] = useState('')

  const handleChange = (e) => {
    setTicker(e.target.value.toUpperCase())
  }

  const handleKeyDown = (event) => {
    const value = ticker
    if (event.key === 'Enter' && value.trim() !== '') {
      navigate(`/ticker/${value.trim().toUpperCase()}`)
    }
  }

  return (
    <div className="app">
      <h1 className="greeting">Bonjour</h1>
      <div className="search-wrapper">
        <div className="search-box">
          <input
            type="text"
            className="search-input"
            placeholder="Entrez un ticker (ex : AAPL, RIO, EOG)"
            aria-label="Rechercher un ticker"
            value={ticker}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            autoFocus
          />
        </div>
      </div>
    </div>
  )
}
