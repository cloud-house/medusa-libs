import { httpUrl } from '../http-url'

describe('httpUrl', () => {
  it('keeps http(s) links, trimmed', () => {
    expect(httpUrl('https://x.pl/t')).toBe('https://x.pl/t')
    expect(httpUrl('http://x.pl')).toBe('http://x.pl')
    expect(httpUrl('  https://x.pl/t ')).toBe('https://x.pl/t')
  })

  it('anything a browser should not open as a parcel link → null', () => {
    for (const value of [
      '#',
      '',
      '   ',
      null,
      undefined,
      'javascript:alert(1)',
      'ftp://x',
      'x.pl',
    ]) {
      expect(httpUrl(value)).toBeNull()
    }
  })
})
