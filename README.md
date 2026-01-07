[discord-badge]: https://img.shields.io/discord/1308123512216748105?label=Pinto%20Discord
[discord-url]: https://pinto.money/discord

# Pinto Dashboard

[![Discord][discord-badge]][discord-url]

https://dashboard.pinto.money

**Displays various protocol metrics for [Pinto](https://github.com/pinto-org/protocol).**

This project is forked from Beanstalk. The original project can be found [here](https://github.com/BeanstalkFarms/Dashboard). The structure of this project is kept similar to the original - from a technical perspective this will allow either repository to benefit from future developments to the other.

## Running locally

Create a new file `.env.local` and configure with your desired chain / RPC URL. See `.env.example`.

Then, run these commands:

```
yarn install
yarn generate
yarn dev --port 4000 # port is optional
```

## Code of Conduct

This project adheres to a [Code of Conduct](CODE_OF_CONDUCT.md) to ensure a welcoming and inclusive environment for all contributors.

## License

[MIT](https://github.com/BeanstalkFarms/Beanstalk/blob/master/LICENSE.txt)
