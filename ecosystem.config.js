// pm2 ecosystem — every wallet / hotkey / port / netuid / process-name value is
// read from the sibling .env at load time. Start with:  pm2 start ecosystem.config.js
//
// Apps:
//   <PM2_NAME>          the live bump miner (neurons/miner.py)
//   <PM2_NAME>_retrain  the daily auto-retrain daemon (auto_retrain.py --daemon)
const fs = require("fs");
const path = require("path");

function loadEnv(dir) {
  const out = {};
  const f = path.join(dir, ".env");
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, "utf8").split("\n")) {
      const s = line.trim();
      if (!s || s.startsWith("#")) continue;
      const i = s.indexOf("=");
      if (i < 0) continue;
      out[s.slice(0, i).trim()] = s.slice(i + 1).trim(); // trim trailing spaces in .env
    }
  }
  return out;
}

const E = loadEnv(__dirname);
const PY = "/root/pokers/.venv/bin/python"; // shared venv provisioned for the fleet
const NAME = E.POKER44_PM2_NAME || "poker44_hot_4";
const NET = E.POKER44_SUBTENSOR_NETWORK || "finney";
const MODEL = path.join(__dirname, "models", "bump_model.joblib");

const commonEnv = {
  PYTHONPATH: __dirname,
  BT_NO_PARSE_CLI_ARGS: "0",
  POKER44_BUMP_MODEL: MODEL,
  POKER44_TOPK_FRAC: E.POKER44_TOPK_FRAC || "0.15",
  POKER44_MODEL_REPO_URL: E.POKER44_MODEL_REPO_URL || "",
  POKER44_MODEL_NAME: E.POKER44_MODEL_NAME || "",
  POKER44_BENCHMARK_REPO_URL: E.POKER44_BENCHMARK_REPO_URL || "",
  POKER44_RETRAIN_HOUR: E.POKER44_RETRAIN_HOUR || "3",
};

module.exports = {
  apps: [
    {
      name: NAME,
      script: "neurons/miner.py",
      interpreter: PY,
      cwd: __dirname,
      args: [
        "--netuid", E.POKER44_NETUID || "126",
        "--wallet.name", E.POKER44_WALLET_NAME,
        "--wallet.hotkey", E.POKER44_WALLET_HOTKEY,
        "--axon.port", E.POKER44_AXON_PORT,
        "--subtensor.network", NET,
        "--blacklist.force_validator_permit",
        "--logging.info",
      ].join(" "),
      env: commonEnv,
      autorestart: true,
      max_restarts: 50,
      restart_delay: 5000,
    },
    {
      name: NAME + "_retrain",
      script: "auto_retrain.py",
      interpreter: PY,
      cwd: __dirname,
      args: "--daemon",
      env: commonEnv,
      autorestart: true,
      max_restarts: 50,
      restart_delay: 10000,
    },
  ],
};
