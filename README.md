# Post to social media from GitHub Actions

This action posts from your own accounts on X, LinkedIn, Bluesky, Reddit, Instagram, Threads, Mastodon
and 36 more platforms, through [ViceVox](https://vicevox.com). Use it to announce a release, share a new
blog post or plan a post for later.

```yaml
name: Announce the release
on:
  release:
    types: [published]

jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: vicevox/post-action@v1
        with:
          api-key: ${{ secrets.VICEVOX_API_KEY }}
          accounts: |
            x:acme
            bluesky:acme.dev
            linkedin:acme
          text: |
            Acme ${{ github.event.release.tag_name }} is out.
            ${{ github.event.release.html_url }}
```

## Set up

1. Sign up at [vicevox.com](https://vicevox.com) and add your accounts. ViceVox has a 7-day trial and costs
   USD 29 to 399 a month. To try the action first, add a sandbox account under **Developers**: it needs no
   plan, and its posts go to no real site.
2. Under **Developers**, create an API key with the scopes `content_read`, `content_write` and
   `content_publish`. Limit it to the accounts that the workflow uses.
3. In your repository, open **Settings > Secrets and variables > Actions** and save the key as
   `VICEVOX_API_KEY`.

## Inputs

| Input | |
| --- | --- |
| `api-key` | The ViceVox API key. Required |
| `accounts` | The accounts that post, one on each line: `platform:handle`, or an account ID. Required |
| `text` | The text of the post |
| `thread` | The posts that follow as a thread, with a line `---` between them |
| `media` | Images, one video or a PDF, one on each line: a path or a public https URL. `path \| alt text` adds an alt text |
| `title` | The title, for example on Reddit or YouTube |
| `link` | The link of a link post, for example on Reddit or Pinterest |
| `destination` | A subreddit, a page, a group, a board or a channel |
| `run-at` | Post later, for example `2027-03-01T09:00:00Z`. 1 minute to 30 days from now |
| `dry-run` | `true` checks the accounts, the fields, the media and the limits of your plan, and publishes nothing |
| `timeout` | How many seconds to wait for the posts to be live. The default is `300` |

The platform IDs are in the [list of platforms](https://api.vicevox.com/v1/platforms), for example `x`,
`linkedin`, `bluesky`, `reddit`, `instagram`, `threads`, `mastodon`, `facebook`, `tiktok` and `youtube`.

## Outputs

| Output | |
| --- | --- |
| `urls` | The URLs of the posts, one on each line |
| `results` | A JSON array with `account`, `platform`, `id`, `status`, `url` and `error` for each account |

The job summary has a table of the posts. When one account fails, the others still post, and the step
fails with the reason.

A run that you start again does not post twice: each account gets the post of one step of one run one time.

## A post with an image on Reddit

```yaml
      - uses: actions/checkout@v6
      - uses: vicevox/post-action@v1
        with:
          api-key: ${{ secrets.VICEVOX_API_KEY }}
          accounts: reddit:acme_dev
          destination: r/selfhosted
          title: Acme 2.0 runs on a Raspberry Pi
          text: The release notes and the image are in the repository.
          media: docs/dashboard.png | The Acme dashboard on a Raspberry Pi
```

## Text from other people

A text such as an issue title can hold anything, and this action posts it from your account. Use text that
your team writes, such as the release notes, or add `run-at` and check the post in ViceVox first.

## Tests

`npm test` runs the unit tests. `npm run test:sandbox` posts to a ViceVox sandbox account, with
`VICEVOX_API_KEY` and `VICEVOX_HANDLE` set.

## Help

Open an [issue](https://github.com/vicevox/post-action/issues) or write to contact@vicevox.com. The
[API reference](https://vicevox.com/docs/actions) has each field of a post. ViceVox is not affiliated with the
platforms or with GitHub.

## Star History

<a href="https://gitdebt.com/vicevox/post-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/vicevox/post-action/chart.svg?theme=dark&animate=1" />
    <img alt="Cumulative GitHub stars for vicevox/post-action over time" src="https://api.gitdebt.com/api/repos/vicevox/post-action/chart.svg?theme=light&animate=1" />
  </picture>
</a>

## Contributors

<a href="https://gitdebt.com/vicevox/post-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/vicevox/post-action/stats/contributors.svg?theme=dark&animate=1" />
    <img alt="Everyone who has landed commits in vicevox/post-action, ranked by commit count" src="https://api.gitdebt.com/api/repos/vicevox/post-action/stats/contributors.svg?theme=light&animate=1" />
  </picture>
</a>

## License

[MIT](LICENSE)
