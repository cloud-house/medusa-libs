import { describe, expect, it } from 'vitest'
import { expiryStrings, vendorCookieNames } from './vendor-cookies'

const HEADER =
  '_ga=1; _ga_X1Y2=2; shop_cart=3; _gcl_au=4; _fbp=5; _fbc=6; _gid=7; shop_consent=1.1.1.20261030; _gat=8'

describe('ciasteczka dostawców przy wycofaniu zgody', () => {
  it('GA4 połączone z Google Ads zapisuje też _gac_gb_<id> – wycofanie je usuwa', () => {
    expect(vendorCookieNames('_gac_gb_ABC123=1.2; shop_cart=3', ['marketing'])).toEqual([
      '_gac_gb_ABC123',
    ])
  })

  it('wybiera tylko ciasteczka Google Analytics, Google Ads i Meta', () => {
    expect(vendorCookieNames(HEADER, ['analytics', 'marketing'])).toEqual([
      '_ga',
      '_ga_X1Y2',
      '_gcl_au',
      '_fbp',
      '_fbc',
      '_gid',
    ])
    expect(vendorCookieNames('', ['analytics', 'marketing'])).toEqual([])
  })

  it('analityczne to Google Analytics, marketingowe to Google Ads i Meta', () => {
    expect(vendorCookieNames(HEADER, ['analytics'])).toEqual(['_ga', '_ga_X1Y2', '_gid'])
    expect(vendorCookieNames(`${HEADER}; _gac_gb_ABC=9`, ['marketing'])).toEqual([
      '_gcl_au',
      '_fbp',
      '_fbc',
      '_gac_gb_ABC',
    ])
    expect(vendorCookieNames(HEADER, [])).toEqual([])
  })

  it('wygasza ciasteczko bez domeny i dla każdej domeny nadrzędnej (bez samej końcówki)', () => {
    const strings = expiryStrings('_ga', 'www.sklep-testowy.pl')
    expect(strings).toEqual(
      expect.arrayContaining([
        '_ga=; Max-Age=0; Path=/',
        '_ga=; Max-Age=0; Path=/; Domain=www.sklep-testowy.pl',
        '_ga=; Max-Age=0; Path=/; Domain=.www.sklep-testowy.pl',
        '_ga=; Max-Age=0; Path=/; Domain=sklep-testowy.pl',
        '_ga=; Max-Age=0; Path=/; Domain=.sklep-testowy.pl',
      ]),
    )
    expect(strings.some((s) => s.endsWith('Domain=.pl') || s.endsWith('Domain=pl'))).toBe(false)
  })

  it('localhost: bez domeny i z Domain=localhost', () => {
    expect(expiryStrings('_fbp', 'localhost')).toEqual([
      '_fbp=; Max-Age=0; Path=/',
      '_fbp=; Max-Age=0; Path=/; Domain=localhost',
    ])
  })
})

describe('own vendor patterns', () => {
  it('a shop can replace the marketing pattern (e.g. TikTok)', () => {
    const custom = { analytics: /^_ga$/, marketing: /^_ttp$/ }
    expect(vendorCookieNames('_ttp=1; _fbp=2', ['marketing'], custom)).toEqual(['_ttp'])
  })
})
