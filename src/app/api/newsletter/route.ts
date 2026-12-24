export function POST(){
  return Response.json({error:'Email subscriptions are unavailable. Use the RSS feed.',feed:'/en/feed.xml'},{status:410});
}
