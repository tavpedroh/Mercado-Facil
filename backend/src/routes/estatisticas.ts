import express from "express";
import { obterResumoEstatisticas } from "../controllers/estatisticasController";
import { analisarPromocao } from "../controllers/promocaoController";
import { validate } from "../middlewares/validate";
import { analisarPromocaoSchema } from "../validators/promocaoValidator";

const router = express.Router();

router.get("/estatisticas/resumo", obterResumoEstatisticas);
router.post(
  "/estatisticas/analisar-promocao",
  validate(analisarPromocaoSchema, "body"),
  analisarPromocao
);

export default router;
