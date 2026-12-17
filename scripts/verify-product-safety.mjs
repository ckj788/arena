import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file, mocks={}) {
  const mod = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, {
    module:mod,exports:mod.exports,URL,Request,Response,AbortSignal,console,
    process:{env:{NEXT_PUBLIC_SUPABASE_URL:'https://fixture.supabase.co'}},
    require(name) { if (name in mocks) return mocks[name]; throw new Error(`Unexpected dependency: ${name}`); },
  });
  return mod.exports;
}
class HttpError extends Error { constructor(status,message) { super(message); this.status=status; } }
const site = load('lib/site.ts');
const safety = load('lib/productSafety.ts');
const taxonomy = load('lib/productTaxonomy.ts');
const pricing = load('lib/productPricing.ts', {'./site':site});
const input = load('lib/server/productInput.ts', {'server-only':{},'@/lib/server/auth':{HttpError},'@/lib/site':site,'@/lib/productTaxonomy':taxonomy,'@/lib/productPricing':pricing});
const base = {title:'Valid Product',tagline:'A useful example product.',url:'https://example.com',makerName:'Maker',makerTwitter:'maker',logo:'🚀',description:'A'.repeat(100),category:'saas',pricingModel:'free'};
for (const field of ['category', 'pricingModel', 'makerName']) {
  for (const value of [undefined, null, '', '   ']) assert.throws(() => input.parseProductInput({...base,[field]:value}), e => e.status === 400, `${field} must be filled in`);
}
assert.throws(() => input.parseProductInput({...base,pricingModel:'unspecified'}), e => e.status === 400);
assert.equal('shipTimeframe' in input.parseProductInput({...base,shipTimeframe:'48h'}),false);
assert.equal(new Set(taxonomy.PRODUCT_CATEGORIES.map(c=>c.value)).size,taxonomy.PRODUCT_CATEGORIES.length);
for (const category of taxonomy.PRODUCT_CATEGORIES) {
  assert.equal(input.parseProductInput({...base,category:category.value}).category,category.value);
  assert.equal(taxonomy.categoryLabel(category.value),null);
}
for (const category of ['ai-tools','developer-tools','productivity','marketing','design-tools','video-tools','founder-tools','saas']) {
  assert.equal(input.parseProductInput({...base,category}).category,category);
}
assert.throws(()=>input.parseProductInput({...base,category:'unknown-category'}),e=>e.status===400);
assert.equal(input.parseProductInput(base).screenshot,'');
const screenshot = 'https://fixture.supabase.co/storage/v1/object/public/product-logos/test/image.jpg';
assert.equal(input.parseProductInput({...base,screenshot}).screenshot,screenshot);
assert.equal(input.parseProductInput({...base,screenshots:Array(5).fill(screenshot)}).screenshots.length,5);
assert.equal(input.parseProductInput({...base,screenshot,screenshots:[]}).screenshot,'');
for (const screenshots of [Array(6).fill(screenshot),[null],[''],['https://evil.example/image.jpg'],'not-an-array']) {
  assert.throws(()=>input.parseProductInput({...base,screenshots}),e=>e.status===400);
}
for(const bad of ['//evil.example/x','/local.png','data:image/svg+xml;base64,AAAA','https://elsewhere.example/image.png','https://fixture.supabase.co/storage/v1/object/public/private/x','https://user:pass@fixture.supabase.co/storage/v1/object/public/product-logos/x','https://fixture.supabase.co:444/storage/v1/object/public/product-logos/x']) {
  assert.throws(()=>input.parseProductInput({...base,screenshot:bad}),e=>e.status===400);
}
for(const url of ['javascript:alert(1)','https://user:pass@example.com','http://127.0.0.1','http://[::ffff:127.0.0.1]','https://foo.local','https://example.com/a b']) {
  assert.throws(()=>input.parseProductInput({...base,url}),e=>e.status===400);
}
assert.equal(site.trustedProductImageUrl('//evil.example/x'),undefined);
assert.equal(site.publicHttpUrl('https://HTTPS://mistol.ai'),'https://mistol.ai/');
assert.equal(safety.productDomainKey('https://WWW.Example.com.:443/path'),'example.com');
assert.notEqual(safety.productDomainKey('https://a.vercel.app'),safety.productDomainKey('https://b.vercel.app'));
assert.notEqual(safety.productDomainKey('https://github.com/owner/a'),safety.productDomainKey('https://github.com/owner/b'));
const linkRel = (submittedAt, moderationStatus = 'unreviewed') => safety.productLinkRel({submittedAt, moderationStatus});
const paid = { submittedAt: '2026-11-28T00:00:00Z', paidWebsiteLink: true };
const verified = { verifiedBadge: true, paidWebsiteLink: false };
assert.equal(safety.productLinkRel(verified, 'profile-website'), 'noopener noreferrer');
assert.match(safety.productLinkRel({ ...verified, websiteDofollow: false }, 'profile-website'), /nofollow/);
assert.match(safety.productLinkRel({ ...paid, websiteDofollow: false }, 'profile-website'), /nofollow/);
assert.equal(safety.productLinkRel({ websiteDofollow: true }, 'profile-website'), 'noopener noreferrer');
assert.match(safety.productLinkRel({ websiteDofollow: true }), /nofollow/);
assert.match(safety.productLinkRel({ websiteDofollow: true, moderationStatus: 'restricted' }, 'profile-website'), /nofollow/);
assert.equal('websiteDofollow' in input.parseProductInput({...base, websiteDofollow:true}), false);
assert.match(safety.productLinkRel(verified), /nofollow/);
assert.match(safety.productLinkRel({ ...verified, moderationStatus: 'restricted' }, 'profile-website'), /nofollow/);
assert.equal('verifiedBadge' in input.parseProductInput({...base, verifiedBadge:true}), false);
assert.equal(safety.productLinkRel(paid, 'profile-website'), 'noopener noreferrer');
assert.match(safety.productLinkRel(paid), /nofollow/);
assert.match(safety.productLinkRel({ ...paid, paidWebsiteLink: false }, 'profile-website'), /nofollow/);
assert.match(safety.productLinkRel({ ...paid, moderationStatus: 'restricted' }, 'profile-website'), /nofollow/);
assert.match(linkRel('2026-11-27T06:15:59.083+00:00'), /ugc nofollow/); // #150
assert.match(safety.productLinkRel({ submittedAt: '2026-10-01T00:00:00Z' }, 'profile-website'), /ugc nofollow/);
assert.match(linkRel('2026-11-27T09:43:40.794Z', 'approved'), /ugc nofollow/); // #151
assert.match(linkRel('2026-11-27T06:15:59.084Z'), /ugc nofollow/);
assert.match(linkRel('2026-10-01T00:00:00Z', 'restricted'), /ugc nofollow/);
for (const missing of ['', 'invalid', '1970-01-01T00:00:00Z']) assert.match(linkRel(missing), /nofollow/);
assert(!safety.isVisibleProduct({moderationStatus:'restricted'}));
const robots = load('app/robots.ts',{'@/lib/site':site}).default();
assert(robots.rules.allow.includes('/api/og/'));
assert(robots.rules.disallow.includes('/api/'));

let authorized=false, admin=false, calls=[], rpcError=null;
const auth = {'server-only':{}, HttpError,
  authenticateRequest:async()=>{if(!authorized)throw new HttpError(401,'Unauthorized');return {user:{id:'verified-user'}};},
  requireAdmin:async()=>{if(!admin)throw new HttpError(403,'Admin required');return {id:'verified-admin'};},
  readJsonRequest:async request=>request.json(),
  getAdminClient:()=>({rpc:async(name,params)=>{calls.push({name,params});return {error:rpcError};}}),
  jsonError:error=>Response.json({error:error.message},{status:error.status||500}),
};
const common={'@/lib/server/auth':auth,'@/lib/supabaseClient':{DB_PREFIX:'shipandbattle_'},'@/lib/arenaStore':{fromDbProduct:x=>x},'@/lib/server/cache':{invalidateProductModeration(){}}};
const reports=load('app/api/arena/reports/route.ts',common);
const moderation=load('app/api/arena/moderation/route.ts',common);
const request=body=>new Request('https://local.test/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const report={productId:'fixture',reason:'spam',note:'Example'};
assert.equal((await reports.POST(request(report))).status,401);assert.equal(calls.length,0);
authorized=true;
assert.equal((await moderation.POST(request({productId:'fixture',action:'approved',note:'Test'}))).status,403);assert.equal(calls.length,0);
for(const body of [null,{}, {...report,productId:'../unsafe'},{...report,reason:'delete'},{...report,note:'x'.repeat(1001)}])assert.equal((await reports.POST(request(body))).status,400);
assert.equal(calls.length,0);
assert.equal((await reports.POST(request({...report,reporter_uid:'spoof'}))).status,200);
assert.equal(calls.at(-1).params.p_reporter,'verified-user');
rpcError={code:'P0001'};assert.equal((await reports.POST(request(report))).status,429);rpcError=null;
admin=true;
assert.equal((await moderation.POST(request({productId:'fixture',action:'approved',note:''}))).status,400);
assert.equal((await moderation.POST(request({productId:'fixture',action:'approved',note:'Verified'}))).status,200);
assert.equal(calls.at(-1).params.p_actor,'verified-admin');
console.log('PASS: input/image URL validation, domain identity, link trust, robots OG exception, report authentication, admin-only moderation, bounded input, verified actor ids and rate-limit responses. All DB calls mocked.');
