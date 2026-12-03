import Header from "../../components/Header/Header";
import FormularioProduto from "../../components/FormularioCadastro/FormularioProduto";
import ImportadorEncarte from "../../components/FormularioCadastro/ImportadorEncarte";
import "./CadastroProduto.css";

const CadastroProduto = () => {
  return (
    <div className="cadastro-produto">
      <Header />
      <main>
        <ImportadorEncarte />
        <FormularioProduto />
      </main>
    </div>
  );
};

export default CadastroProduto;
