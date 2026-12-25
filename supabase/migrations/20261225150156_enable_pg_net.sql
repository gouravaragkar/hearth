-- The daily bill reminder job calls net.http_post, which this extension provides.
create extension if not exists pg_net with schema extensions;
