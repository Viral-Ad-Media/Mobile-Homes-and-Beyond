# One-off editorial SEO pass (Nov 2026). Kept for the record; already applied to content/site.json.
import json, re, sys
P = 'content/site.json'
d = json.load(open(P))
HUD = 'https://www.hud.gov/program_offices/housing/rmra/mhs/mhshome'
AFF = re.compile(r'(amzn\.to|amazon\.)', re.I)

def hud_para(material):
    return (f'<p>Whatever material you choose, check your local building rules first. The federal installation standards for manufactured homes, '
            f'including ventilation for skirted crawl spaces, come from <a href="{HUD}" target="_blank" rel="noopener">HUD\'s Manufactured Housing Program</a>, '
            f'and many counties add their own requirements for {material} on top of them.</p>')

S = {
 'mobile-home-skirting': dict(
   seoTitle='Mobile Home Skirting: Best Ideas and Easy Install Tips 2026',
   seoDescription='Mobile home skirting ideas compared: vinyl, metal, wood, brick, stone and concrete, with the benefits of each and easy installation tips.',
   featuredImage='/wp-content/uploads/2023/02/Mobile-Home-Skirting_Artboard-1.jpg',
   featuredImageAlt='Mobile home skirting ideas on a single-wide home', hud='mobile home skirting',
   close='Whichever look you pick, good mobile home skirting keeps pests out, protects the pipes and pays for itself in lower energy bills.'),
 'mobilehome-wood-skirting': dict(
   seoTitle='Mobile Home Wood Skirting: Best Board Options for 2026',
   seoDescription='Mobile home wood skirting ideas: the best wood boards for 2026, their pros and cons, costs, and how to keep wood skirting from rotting.',
   featuredImageAlt='Mobile home wood skirting made from painted boards', hud='wood skirting',
   close='Choose rot-resistant boards, seal them well and leave room for vents, and mobile home wood skirting will give your home a warm, natural look for years.'),
 'metal-mobilehome-skirting': dict(
   seoTitle='Metal Mobile Home Skirting: 7 Easy Installation Steps',
   seoDescription='Metal mobile home skirting is rigid, affordable and fire resistant. Follow 7 easy installation steps and get the right accessories for the job.',
   featuredImageAlt='Metal mobile home skirting panels installed around a home', hud='metal skirting',
   close='Measure carefully, use a solid track and leave vent openings, and metal mobile home skirting will stay straight and rust-free for decades.'),
 'mobilehomes-vinyl-skirting': dict(
   seoTitle='Vinyl Skirting: Top 5 Panels and Easy Install Steps',
   seoDescription='Vinyl skirting for mobile homes is affordable and low maintenance. Compare the top 5 vinyl skirting panels and follow simple steps to install them.',
   featuredImageAlt='Vinyl skirting panels on a mobile home', hud='vinyl skirting',
   close=None),
 'mobilehomes-concrete-skirting': dict(
   seoTitle='Concrete Skirting for Mobile Homes: 2026 Easy Install Guide',
   seoDescription='Concrete skirting is durable and long-lasting. Learn the easy steps to install concrete skirting on a mobile home, the costs and how to maintain it.',
   featuredImageAlt='Concrete skirting around the base of a mobile home', hud='concrete skirting', close=None),
 'mobilehomes-brick-skirting': dict(
   seoTitle="Brick Skirting: 7 Proven Reasons It's Worth the Cost",
   seoDescription='Brick skirting is low maintenance, a good insulator and lasts for decades. Here are 7 reasons to use brick skirting on your mobile home, plus upkeep tips.',
   featuredImageAlt='Brick skirting on a mobile home', hud='brick skirting', close=None),
 'best-mobile-homes-faux-stone-skirting': dict(
   seoTitle='Faux Stone Skirting: Best 2026 Panels and Easy Install Tips',
   seoDescription='Faux stone skirting is lightweight, durable and DIY friendly. Compare the best faux stone skirting panels for 2026 and learn how to install them.',
   featuredImageAlt='Faux stone skirting panels on a mobile home', hud='faux stone skirting',
   close='For a stone look without the weight or the mason, faux stone skirting is one of the easiest upgrades you can make to a mobile home.'),
 'mobile-homes-fiber-cement-skirting-installation': dict(
   seoTitle='Fiber Cement Skirting: Best Install Kits and Benefits (2026)',
   seoDescription='Fiber cement skirting is water resistant, fireproof and eco friendly. See the best fiber cement skirting installation kits and the benefits for mobile homes.',
   featuredImageAlt='Fiber cement skirting installed on a mobile home', hud='fiber cement skirting',
   close='If you want skirting that resists water, fire and pests with little upkeep, fiber cement skirting is worth the extra effort to install.'),
 'best-mobile-homes-lattice-skirting': dict(
   seoTitle='Lattice Skirting: 3 Types and the Best for Mobile Homes',
   seoDescription='Lattice skirting is one of the cheapest ways to skirt a mobile home. Compare vinyl, wood and HDPE lattice skirting and pick the best for your home.',
   featuredImageAlt='White lattice skirting around a mobile home', hud='lattice skirting',
   close='Lattice skirting keeps costs low and airflow high, so it is a smart pick if you want a simple, breathable finish around your mobile home.'),
 'mobile-home-skirting-repair': dict(
   seoTitle='Mobile Home Skirting Repair: Easy Fixes and Damage Signs',
   featuredImageAlt='Mobile home skirting repair on a damaged vinyl panel', hud=None, close=None),
 'mobile-home-underpinning-vs-skirting': dict(
   seoTitle='Mobile Home Underpinning vs Skirting: Best Choice for 2026',
   featuredImageAlt='Mobile home underpinning compared with skirting', hud=None, close=None),
 'manufactured-home-financing-options': dict(
   seoTitle='Manufactured Home Financing 2026: Best Loans and Rates',
   featuredImageAlt='Manufactured home financing options compared', hud=None, close=None),
 'cost-of-a-manufactured-home-in-2026': dict(
   seoDescription='The cost of a manufactured home in 2026: Census prices for single and double-wide homes, plus the land, foundation and setup costs dealers leave out.',
   featuredImageAlt='Cost of a manufactured home in 2026, single-wide and double-wide', hud=None, close=None),
}

def fix_rel(html):
    def rep(m):
        tag = m.group(0)
        href = re.search(r'href="([^"]*)"', tag)
        href = href.group(1) if href else ''
        if not re.match(r'https?://', href) or 'mobilehomesandbeyond.com' in href: return tag
        rel = 'nofollow sponsored noopener' if AFF.search(href) else 'noopener'
        tag = re.sub(r'\s+rel="[^"]*"', '', tag)
        return tag[:-1] + f' rel="{rel}">'
    return re.sub(r'<a\b[^>]*>', rep, html)

def words(s): return len(re.findall(r"[\w']+", re.sub(r'<[^>]+>', ' ', s)))

def split_long(html):
    def rep(m):
        inner = m.group(2)
        if words(inner) <= 120 or '<' in re.sub(r'</?(a|strong|em|b|i)\b[^>]*>', '', inner): return m.group(0)
        sents = re.split(r'(?<=[.!?])\s+(?=[A-Z])', inner)
        if len(sents) < 2: return m.group(0)
        half = words(inner) / 2; acc = 0
        for i, s in enumerate(sents):
            acc += words(s)
            if acc >= half: break
        i = min(i, len(sents) - 2)
        return f'<p{m.group(1)}>' + ' '.join(sents[:i+1]) + f'</p><p{m.group(1)}>' + ' '.join(sents[i+1:]) + '</p>'
    return re.sub(r'<p(\b[^>]*)>([\s\S]*?)</p>', rep, html)

CONC = re.compile(r'<h2\b[^>]*>\s*(?:<[^>]+>\s*)*(Conclusion|Final Thoughts|Takeaway)[\s\S]*?</h2>', re.I)

for e in d['entries']:
    s = S.get(e['slug'])
    if not s: continue
    h = fix_rel(e['html'])
    h = split_long(h)
    m = CONC.search(h)
    if s.get('hud') and HUD not in h:
        para = hud_para(s['hud'])
        h = h[:m.start()] + para + h[m.start():] if m else h + para
        m = CONC.search(h)
    if s.get('close') and m:
        end = h.find('</p>', m.end())
        if end > 0: h = h[:end+4] + f'<p>{s["close"]}</p>' + h[end+4:]
    e['html'] = h
    for k in ('seoTitle', 'seoDescription', 'featuredImage', 'featuredImageAlt'):
        if s.get(k): e[k] = s[k]
    t, dsc = e.get('seoTitle') or '', e.get('seoDescription') or ''
    assert len(t) <= 60, (e['slug'], len(t)); assert 120 <= len(dsc) <= 160, (e['slug'], len(dsc))

for e in d['entries']:
    e.setdefault('featuredImageAlt', None); e.setdefault('showToc', e['type'] == 'post'); e.setdefault('focusKeyword', '')
    e['html'] = fix_rel(e['html'])
json.dump(d, open(P, 'w'), ensure_ascii=False, indent=2); open(P, 'a').write('\n')
